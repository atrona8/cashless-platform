jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { EventsList } from '@/features/events/events-list';
import { EventDetail } from '@/features/events/event-detail';
import { renderWithShell, DEMO_OPERATOR_ID } from '../support/render';

const mockGet = bffGet as jest.Mock;
beforeEach(() => mockGet.mockReset());

const EV = {
  event_id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  operator_id: DEMO_OPERATOR_ID,
  organizer_id: 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb',
  name: 'Festival Test',
  currency: 'XOF',
  timezone: 'Asia/Tokyo',
  status: 'LIVE',
  starts_at: '2026-12-04T15:00:00Z',
  ends_at: null,
};

describe('liste des événements', () => {
  it("rend les lignes, dates dans le fuseau de l'événement, et filtre par statut", async () => {
    mockGet.mockResolvedValue({ data: [EV], next_cursor: null, has_more: false });
    renderWithShell(<EventsList />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByRole('link', { name: 'Festival Test' })).toHaveAttribute(
      'href',
      '/fr/events/' + EV.event_id,
    );
    // 15:00 UTC = 5 déc., 00:00 à Tokyo (l'année n'apparaît que si elle diffère de l'année courante)
    expect(screen.getByText(/^5 déc\.(?: 2026)?, 00:00$/)).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(
      'listEvents',
      expect.objectContaining({ operator_id: DEMO_OPERATOR_ID, limit: 50 }),
    );
    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'CLOSED');
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listEvents',
        expect.objectContaining({ status: 'CLOSED', cursor: undefined }),
      ),
    );
  });

  it('liste vide : message explicite', async () => {
    mockGet.mockResolvedValue({ data: [], next_cursor: null, has_more: false });
    renderWithShell(<EventsList />);
    expect(await screen.findByText('Aucun événement pour le moment.')).toBeInTheDocument();
  });

  it('sans le rôle : accès refusé, aucun appel', () => {
    renderWithShell(<EventsList />, { roles: ['CASHIER'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('en anglais : aucune clé brute', async () => {
    mockGet.mockResolvedValue({ data: [EV], next_cursor: null, has_more: false });
    const { container } = renderWithShell(<EventsList />, { locale: 'en' });
    await screen.findByText('Festival Test');
    expect(within(screen.getByRole('table')).getByText('Live')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\b(list|col|status|filter)\.[A-Za-z]+/);
  });
});

describe("fiche d'un événement", () => {
  it('404 : « introuvable »', async () => {
    mockGet.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<EventDetail eventId={EV.event_id} />);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
  });

  it("rend l'en-tête, la configuration et les liens permis", async () => {
    mockGet.mockImplementation(async (op: string) =>
      op === 'getEvent'
        ? EV
        : {
            reversal_window_minutes: {
              value: 30,
              level: 'EVENT',
              version: 2,
              config_version_id: 'x',
              provisional: false,
            },
            custom_key: {
              value: { a: 1 },
              level: null,
              version: null,
              config_version_id: null,
              provisional: true,
            },
          },
    );
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByRole('heading', { name: 'Festival Test' })).toBeInTheDocument();
    // Lisible sans connaître les clés (demande du porteur du 10/12/2026) : nom du catalogue, aide, qui l'a réglée.
    expect(await screen.findByText("Délai d'annulation (minutes)")).toBeInTheDocument();
    expect(
      screen.getByText('Temps pendant lequel une opération peut être annulée.'),
    ).toBeInTheDocument();
    expect(screen.getByText("Réglé par : l'événement")).toBeInTheDocument();
    expect(screen.queryByText(/reversal_window_minutes|version 2/)).toBeNull();
    // piste des six étapes : LIVE est l'étape en cours
    expect(
      screen.getAllByRole('listitem').filter((li) => li.getAttribute('aria-current') === 'step'),
    ).toHaveLength(1);
    expect(screen.getByText('Étape 2 sur 6')).toBeInTheDocument();
    expect(screen.getByText('Custom key')).toBeInTheDocument();
    expect(screen.getByText('{"a":1}')).toBeInTheDocument();
    expect(screen.getByText('Provisoire')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ventes' })).toHaveAttribute(
      'href',
      '/fr/sales?eventId=' + EV.event_id,
    );
    expect(screen.getByRole('link', { name: 'Anomalies' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Finances' })).toHaveAttribute(
      'href',
      '/fr/finance/' + EV.event_id,
    );
  });

  it('SUPERVISOR : pas de lien Anomalies ni Finances', async () => {
    mockGet.mockResolvedValue(EV);
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['SUPERVISOR'] });
    await screen.findByRole('heading', { name: 'Festival Test' });
    expect(screen.getByRole('link', { name: 'Ventes' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Anomalies' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Finances' })).toBeNull();
  });
});

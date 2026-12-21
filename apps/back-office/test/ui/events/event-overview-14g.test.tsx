jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { EventDetail } from '@/features/events/event-detail';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
const EV = {
  event_id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  operator_id: '11111111-1111-4111-8111-111111111111',
  organizer_id: 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb',
  name: 'Festival Test',
  currency: 'XOF',
  timezone: 'UTC',
  status: 'LIVE',
  starts_at: null,
  ends_at: null,
};
const sale = (hour: number, i: number) => ({
  sale_id: `s${hour}-${i}`,
  occurred_at: `2026-12-05T${String(hour).padStart(2, '0')}:10:00Z`,
  amount: 1000,
  status: 'VALID',
});
const page = (data: unknown[], more = false) => ({
  data,
  has_more: more,
  next_cursor: more ? 'c' : null,
});

function reads(
  o: { sales?: () => unknown; anomalies?: () => unknown; conditions?: () => unknown } = {},
) {
  mockGet.mockImplementation(async (op: string) => {
    switch (op) {
      case 'getEvent':
        return EV;
      case 'listEventSales':
        return o.sales ? o.sales() : page([sale(10, 1), sale(11, 1), sale(12, 1), sale(12, 2)]);
      case 'listAnomalies':
        return o.anomalies
          ? o.anomalies()
          : page([
              { anomaly_id: 'a1', kind: 'K', created_at: '2026-12-05T10:00:00Z' },
              { anomaly_id: 'a2', kind: 'K', created_at: '2026-12-05T10:00:00Z' },
            ]);
      case 'getEventStatusConditions':
        return o.conditions
          ? o.conditions()
          : [
              { code: 'OK_ONE', met: true, detail: 'ok', source: 'DATABASE' },
              { code: 'MISSING_ONE', met: false, detail: 'manque', source: 'DATABASE' },
            ];
      case 'listDevices':
        return page([]);
      default:
        return {};
    }
  });
}

beforeEach(() => mockGet.mockReset());

describe('vue d’ensemble 14g', () => {
  it('superviseur (sans les graphes) : ventes par heure sur la liste bornée, lecture VALID', async () => {
    reads();
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByRole('img', { name: /3/ })).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(
      'listEventSales',
      expect.objectContaining({ event_id: EV.event_id, status: 'VALID', limit: 50 }),
    );
  });

  it('plafond : 10 pages pleines affichent la mention', async () => {
    reads({ sales: () => page([sale(10, 1)], true) });
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['SUPERVISOR'] });
    await screen.findByRole('img', { name: /1/ });
    expect(mockGet.mock.calls.filter((c) => c[0] === 'listEventSales')).toHaveLength(10);
    expect(await screen.findByText(/500/)).toBeInTheDocument();
  });

  it('organisateur : ventes par les totaux de l’API, aucune liste de ventes lue', async () => {
    reads();
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Festival Test');
    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith('getEventActivityChart', {
        event_id: EV.event_id,
        period: 'EVENT',
      }),
    );
    expect(mockGet.mock.calls.some((c) => c[0] === 'listEventSales')).toBe(false);
    expect(screen.getByRole('link', { name: 'Graphes' })).toHaveAttribute(
      'href',
      `/fr/events/${EV.event_id}/charts`,
    );
  });

  it('« À traiter » : anomalies et condition non remplie, avec leurs liens', async () => {
    reads();
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    const anomalies = await screen.findByRole('link', { name: '2 anomalies ouvertes' });
    expect(anomalies).toHaveAttribute('href', '/fr/anomalies?eventId=' + EV.event_id);
    const cond = await screen.findByRole('link', { name: /MISSING_ONE/ });
    expect(cond).toHaveAttribute('href', '/fr/events/' + EV.event_id + '#conditions');
    expect(screen.queryByRole('link', { name: /OK_ONE/ })).toBeNull();
  });

  it('« À traiter » : une condition sans valeur (met null ou absent) n’est pas à traiter', async () => {
    reads({
      anomalies: () => page([]),
      conditions: () => [
        { code: 'UNKNOWN_NULL', met: null, detail: 'inconnu', source: 'DATABASE' },
        { code: 'UNKNOWN_ABSENT', detail: 'inconnu', source: 'DATABASE' },
        { code: 'MISSING_ONE', met: false, detail: 'manque', source: 'DATABASE' },
      ],
    });
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByRole('link', { name: /MISSING_ONE/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /UNKNOWN_NULL/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /UNKNOWN_ABSENT/ })).toBeNull();
  });

  it('rien à traiter', async () => {
    reads({
      anomalies: () => page([]),
      conditions: () => [{ code: 'OK_ONE', met: true, detail: 'ok', source: 'DATABASE' }],
    });
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Rien à traiter.')).toBeInTheDocument();
  });

  it("une source en erreur n'efface pas l'autre", async () => {
    reads({ conditions: () => Promise.reject(new ApiFailure({ status: 500, code: 'INTERNAL' })) });
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByRole('link', { name: '2 anomalies ouvertes' })).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'À traiter' }).closest('div')!.parentElement!;
    expect(await within(card).findAllByRole('alert')).not.toHaveLength(0);
  });

  it('sans listEventSales : pas de carte graphique, aucune lecture', async () => {
    reads();
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['PLATFORM_ADMIN'] });
    await screen.findByText('Festival Test');
    expect(screen.queryByText('Ventes par heure')).toBeNull();
    expect(mockGet.mock.calls.some((c) => c[0] === 'listEventSales')).toBe(false);
  });
});

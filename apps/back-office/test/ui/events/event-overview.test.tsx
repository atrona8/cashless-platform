jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { EventDetail } from '@/features/events/event-detail';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;
const EV = {
  event_id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  operator_id: '11111111-1111-4111-8111-111111111111',
  organizer_id: 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb',
  name: 'Festival Test',
  currency: 'XOF',
  timezone: 'Africa/Dakar',
  status: 'LIVE',
  starts_at: null,
  ends_at: null,
};

function reads(overrides: Record<string, unknown> = {}) {
  mockGet.mockImplementation(async (op: string) => {
    if (op in overrides) {
      const v = overrides[op];
      if (v instanceof Error) throw v;
      return v;
    }
    switch (op) {
      case 'getEvent':
        return EV;
      case 'getEventStatusConditions':
        return [{ code: 'TRANSITION_ALLOWED', met: true, detail: 'ok', source: 'DATABASE' }];
      case 'getEventRemainingBalances':
        return {
          event_id: EV.event_id,
          currency: 'XOF',
          as_of: '2026-12-05T10:00:00Z',
          wallet_count: 7,
          paid_total: 1234567,
          promo_total: 89,
        };
      case 'getEventOfflineRisk':
        return {
          event_id: EV.event_id,
          currency: 'XOF',
          max_total_risk: 400000,
          offline_devices: 3,
          devices: [],
          computed_at: '2026-12-05T10:00:00Z',
        };
      case 'listAnomalies':
        return {
          data: [{ anomaly_id: 'a1', kind: 'CASH_DIFF', created_at: '2026-12-05T10:00:00Z' }],
          has_more: false,
          next_cursor: null,
        };
      case 'listDevices':
        return {
          data: [{ device_id: 'd1', serial: 'TPE-BAR-01', status: 'ACTIVE' }],
          has_more: false,
          next_cursor: null,
        };
      default:
        return {};
    }
  });
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

describe("vue d'ensemble", () => {
  it("organisateur : chaque valeur est celle de l'API, sans calcul", async () => {
    reads();
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Passage autorisé')).toBeInTheDocument();
    expect(await screen.findByText('TPE-BAR-01')).toBeInTheDocument();
    expect(screen.getByText('Écart de caisse')).toBeInTheDocument();
    const balances = screen.getByText('Soldes restants').closest('div')!.parentElement!;
    expect(within(balances).getByText('7')).toBeInTheDocument();
    expect(within(balances).getByText(/1.?234.?567/)).toBeInTheDocument();
    expect(within(balances).getByText(/\b89\b/)).toBeInTheDocument();
    const risk = screen.getByText('Risque hors ligne').closest('div')!.parentElement!;
    expect(within(risk).getByText(/400.?000/)).toBeInTheDocument();
    expect(within(risk).getByText('3')).toBeInTheDocument();
  });

  // Demande du porteur du 10/12/2026 : « À traiter » dit quoi faire, sans code brut.
  it('condition non remplie : nom clair et action à faire, jamais le code', async () => {
    reads({
      getEventStatusConditions: [
        {
          code: 'PAYOUT_PENDING_ZERO',
          met: false,
          detail: 'Des versements initiés…',
          source: 'DATABASE',
        },
      ],
    });
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(
      await screen.findByText(
        'Versements confirmés : Confirmez (ou annulez) les versements déjà lancés.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/PAYOUT_PENDING_ZERO/)).toBeNull();
  });

  it('valeur absente : « Non disponible »', async () => {
    reads({ getEventRemainingBalances: {} });
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Soldes restants');
    expect((await screen.findAllByText('Non disponible')).length).toBeGreaterThanOrEqual(4);
  });

  it("une carte en erreur n'efface pas les autres", async () => {
    reads({ getEventOfflineRisk: new ApiFailure({ status: 500, code: 'INTERNAL' }) });
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('TPE-BAR-01')).toBeInTheDocument();
    expect(screen.getByText('Passage autorisé')).toBeInTheDocument();
    expect(screen.getByText('Risque hors ligne')).toBeInTheDocument();
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
  });

  it('organisateur : liens vers réglages, hors ligne et clôture', async () => {
    reads();
    renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: ['ORGANIZER_ADMIN'] });
    const base = '/fr/events/' + EV.event_id;
    expect(await screen.findByRole('link', { name: 'Réglages' })).toHaveAttribute(
      'href',
      base + '/settings',
    );
    expect(screen.getByRole('link', { name: 'Politique hors ligne' })).toHaveAttribute(
      'href',
      base + '/offline',
    );
    expect(screen.getByRole('link', { name: 'Clôture' })).toHaveAttribute(
      'href',
      base + '/closing',
    );
  });

  it.each([
    [
      'PLATFORM_ADMIN',
      ['getEventStatusConditions'],
      ['getEventRemainingBalances', 'getEventOfflineRisk', 'listAnomalies', 'listDevices'],
    ],
    [
      'OPERATOR_ADMIN',
      ['getEventStatusConditions', 'getEventRemainingBalances', 'getEventOfflineRisk'],
      [],
    ],
    [
      'SUPERVISOR',
      ['getEventStatusConditions'],
      ['getEventRemainingBalances', 'getEventOfflineRisk', 'listAnomalies'],
    ],
  ] as const)(
    '%s : fiche rendue, sans lien nouveau, cartes selon les droits',
    async (role, allowed, denied) => {
      reads();
      renderWithShell(<EventDetail eventId={EV.event_id} />, { roles: [role] });
      expect(await screen.findByRole('heading', { name: 'Festival Test' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Réglages' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Politique hors ligne' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Clôture' })).toBeNull();
      const called = mockGet.mock.calls.map((c) => c[0]);
      for (const op of denied) expect(called).not.toContain(op);
      for (const op of allowed) {
        await screen.findByText(
          {
            getEventStatusConditions: 'Conditions du prochain passage de statut',
            getEventRemainingBalances: 'Soldes restants',
            getEventOfflineRisk: 'Risque hors ligne',
          }[op as string] as string,
        );
      }
      expect(mockPost).not.toHaveBeenCalled();
    },
  );

  it('aucun attribut style', async () => {
    reads();
    const { container } = renderWithShell(<EventDetail eventId={EV.event_id} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await screen.findByText('TPE-BAR-01');
    expect(container.querySelector('[style]')).toBeNull();
  });
});

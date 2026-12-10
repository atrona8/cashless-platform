jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { FinancePage } from '@/features/finance/finance-page';
import { CashSessionPage } from '@/features/finance/cash-session-page';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';
import { EVENT_ID, ORGANIZER_ID, page, routeGet } from './support';

const mockGet = bffGet as jest.Mock;
const calls = (op: string) => mockGet.mock.calls.filter((c) => c[0] === op);

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
});

const NO_DATA = {
  getPartyStatement: page([], { party_kind: 'ORGANIZER', closing_balance: 0 }),
  getEventRemainingBalances: {
    as_of: '2026-12-13T10:00:00Z',
    wallet_count: 0,
    paid_total: 0,
    promo_total: 0,
  },
  listCashSessions: page([]),
  listPayoutEntitlements: page([]),
  listPayouts: page([]),
  getLedgerReconciliation: { data: [] },
};

describe('onglets', () => {
  test('ORGANIZER_ADMIN voit les six onglets', async () => {
    routeGet(mockGet, NO_DATA);
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    const nav = await screen.findByRole('navigation', { name: 'Sections des finances' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual([
      'Relevé',
      'Soldes restants',
      'Caisses',
      'Versements',
      'Rapprochement',
      'Export comptable',
    ]);
    expect(await screen.findByText('Festival A', { exact: false })).toBeInTheDocument();
  });

  test('SUPERVISOR voit caisses et rapprochement seulement', async () => {
    routeGet(mockGet, NO_DATA);
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    const nav = await screen.findByRole('navigation');
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Caisses', 'Rapprochement']);
    expect(await screen.findByText('Aucune session de caisse.')).toBeInTheDocument();
  });

  test('aucun droit : AccessDenied', () => {
    routeGet(mockGet, NO_DATA);
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['CASHIER'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  test('adresse directe d’un onglet interdit : AccessDenied, sans appel de données', async () => {
    navigationSpies.search = 'tab=statement';
    routeGet(mockGet, NO_DATA);
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(calls('getPartyStatement')).toHaveLength(0);
  });
});

describe('relevé', () => {
  const lines = (n: number, from = 0) =>
    Array.from({ length: n }, (_, i) => ({
      transaction_id: `00000000-0000-4000-8000-${String(from + i).padStart(12, '0')}`,
      occurred_at: '2026-12-12T21:00:00Z',
      type: 'PURCHASE',
      label: `ligne ${from + i}`,
      amount: -1500,
    }));

  test('ORGANIZER : party_id = organizer_id ; solde en FCFA ; pagination', async () => {
    navigationSpies.search = 'tab=statement';
    routeGet(mockGet, {
      ...NO_DATA,
      getPartyStatement: (p: Record<string, unknown> | undefined) =>
        p?.cursor
          ? page(lines(1, 50), { closing_balance: 12000 })
          : { ...page(lines(2), { closing_balance: 12000 }), next_cursor: 'c1', has_more: true },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('ligne 0')).toBeInTheDocument();
    const first = calls('getPartyStatement')[0]![1];
    expect(first).toMatchObject({ party_kind: 'ORGANIZER', party_id: ORGANIZER_ID });
    expect(screen.getByText(/12\s000\sFCFA/)).toBeInTheDocument();
    expect(screen.getAllByText(/−1\s500\sFCFA/).length).toBe(2);
    expect(screen.getAllByText('Vente').length).toBe(2);
    await userEvent.click(screen.getByRole('button', { name: 'Charger la suite' }));
    expect(await screen.findByText('ligne 50')).toBeInTheDocument();
    expect(calls('getPartyStatement')[1]![1]).toMatchObject({ cursor: 'c1' });
  });

  test('OPERATOR : aucun party_id envoyé', async () => {
    navigationSpies.search = 'tab=statement';
    routeGet(mockGet, NO_DATA);
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Aucune écriture pour cette partie.');
    const p = calls('getPartyStatement')[0]![1];
    expect(p.party_kind).toBe('OPERATOR');
    expect(p).not.toHaveProperty('party_id');
  });

  test('403 : AccessDenied sur l’onglet', async () => {
    navigationSpies.search = 'tab=statement';
    routeGet(mockGet, {
      ...NO_DATA,
      getPartyStatement: new ApiFailure({ status: 403, code: 'FORBIDDEN' }),
    });
    const { onForbidden } = renderWithShell(<FinancePage eventId={EVENT_ID} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    expect(await screen.findByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(onForbidden).toHaveBeenCalled();
  });

  test('état vide', async () => {
    navigationSpies.search = 'tab=statement';
    routeGet(mockGet, NO_DATA);
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Aucune écriture pour cette partie.')).toBeInTheDocument();
  });
});

describe('soldes restants', () => {
  test('en UV', async () => {
    navigationSpies.search = 'tab=balances';
    routeGet(mockGet, {
      ...NO_DATA,
      getEventRemainingBalances: {
        as_of: '2026-12-13T10:00:00Z',
        wallet_count: 42,
        paid_total: 125000,
        promo_total: 3000,
      },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/125\s000\sUV/)).toBeInTheDocument();
    expect(screen.getByText(/3\s000\sUV/)).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.queryByText(/FCFA/)).toBeNull();
  });
});

describe('caisses', () => {
  const session = (over: Record<string, unknown>) => ({
    cash_session_id: '66666666-6666-4666-8666-666666666666',
    cash_account_id: '77777777-7777-4777-8777-777777777777',
    device_id: null,
    status: 'CLOSED',
    opened_by: '88888888-8888-4888-8888-888888888888',
    opened_at: '2026-12-12T20:00:00Z',
    counted_amount: 9000,
    expected_amount: 10000,
    difference: -1000,
    cash_diff_anomaly_id: '99999999-9999-4999-8999-999999999999',
    ...over,
  });

  test('écart non nul : badge et lien vers les anomalies', async () => {
    navigationSpies.search = 'tab=cash';
    routeGet(mockGet, { ...NO_DATA, listCashSessions: page([session({})]) });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/−1\s000\sFCFA/)).toBeInTheDocument();
    expect(screen.getByText(/−1\s000\sFCFA/).closest('span.text-red')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Voir les anomalies' })).toHaveAttribute(
      'href',
      `/fr/anomalies?eventId=${EVENT_ID}`,
    );
    expect(screen.getByRole('link', { name: 'Détail' })).toHaveAttribute(
      'href',
      `/fr/finance/${EVENT_ID}/cash/66666666-6666-4666-8666-666666666666`,
    );
  });

  test('détail d’une session : dernier comptage', async () => {
    routeGet(mockGet, {
      getCashSession: session({
        last_count: {
          counted_amount: 9000,
          counted_at: '2026-12-13T00:00:00Z',
          counted_by: '88888888-8888-4888-8888-888888888888',
        },
      }),
    });
    renderWithShell(
      <CashSessionPage eventId={EVENT_ID} cashSessionId="66666666-6666-4666-8666-666666666666" />,
      { roles: ['SUPERVISOR'] },
    );
    expect(await screen.findByText('Dernier comptage')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText(/9\s000\sFCFA/).length).toBe(2));
    // Libellé `user` : identifiant abrégé, identifiant complet en title.
    expect(screen.getAllByTitle('88888888-8888-4888-8888-888888888888')[0]).toHaveTextContent(
      '88888888',
    );
    expect(calls('getCashSession')[0]![1]).toEqual({
      cash_session_id: '66666666-6666-4666-8666-666666666666',
    });
  });
});

describe('versements et rapprochement', () => {
  it('libellé : bénéficiaire du droit abrégé, identifiant complet en title', async () => {
    navigationSpies.search = 'tab=payouts';
    routeGet(mockGet, {
      ...NO_DATA,
      listPayoutEntitlements: page([
        {
          party_id: ORGANIZER_ID,
          party_kind: 'ORGANIZER',
          currency: 'XOF',
          net_claim: 500000,
          pending_payouts: 100000,
          available: 400000,
        },
      ]),
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText(/400\s000\sFCFA/);
    const label = screen.getAllByTitle(ORGANIZER_ID)[0]!;
    expect(label).toHaveTextContent(ORGANIZER_ID.slice(0, 8));
    expect(screen.queryByText(ORGANIZER_ID)).not.toBeInTheDocument();
  });

  test('actions limitées au lot, à la confirmation et à l’export (lecture seule levée, WP10)', async () => {
    navigationSpies.search = 'tab=payouts';
    routeGet(mockGet, {
      ...NO_DATA,
      listPayoutEntitlements: page([
        {
          party_id: ORGANIZER_ID,
          party_kind: 'ORGANIZER',
          currency: 'XOF',
          net_claim: 500000,
          pending_payouts: 100000,
          available: 400000,
        },
      ]),
      listPayouts: page([
        {
          payout_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          beneficiary_party_id: ORGANIZER_ID,
          amount: 100000,
          currency: 'XOF',
          method: 'WAVE',
          status: 'INITIATED',
          external_reference: null,
          failure_reason: null,
          initiated_at: '2026-12-13T10:00:00Z',
        },
      ]),
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/400\s000\sFCFA/)).toBeInTheDocument();
    expect(await screen.findByText('Wave')).toBeInTheDocument();
    // Avant le WP10 : aucun bouton (C-005). Désormais seulement les trois actions du lot, rien d'autre.
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Demander un lot',
      'Confirmer le virement',
      'Exporter le lot',
      // Même export du lot, au format Excel (porteur, 10/12/2026 : CSV et Excel au moins) : aucune action de plus.
      'Télécharger en Excel',
    ]);
    expect(calls('listPayouts')[0]![1]).toMatchObject({ ledger_id: expect.any(String) });
  });

  test('états vides des deux blocs', async () => {
    navigationSpies.search = 'tab=payouts';
    routeGet(mockGet, NO_DATA);
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Aucun droit à versement.')).toBeInTheDocument();
    expect(await screen.findByText('Aucun versement.')).toBeInTheDocument();
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { CashSessionPage } from '@/features/finance/cash-session-page';
import { FinancePage } from '@/features/finance/finance-page';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';
import { EVENT_ID, ORGANIZER_ID, page, routeGet } from './support';

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;
const CS = '66666666-6666-4666-8666-666666666666';
const PAYOUT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BATCH = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockReset();
  mockPost.mockReset();
  navigationSpies.search = 'tab=payouts';
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

const ENT = {
  party_id: ORGANIZER_ID,
  party_kind: 'ORGANIZER',
  currency: 'XOF',
  net_claim: 500000,
  pending_payouts: 100000,
  available: 400000,
};
const PAYOUT_ROW = {
  payout_id: PAYOUT,
  approval_request_id: BATCH,
  beneficiary_party_id: ORGANIZER_ID,
  amount: 100000,
  currency: 'XOF',
  method: 'WAVE',
  status: 'INITIATED',
  external_reference: null,
  failure_reason: null,
  initiated_at: '2026-12-13T10:00:00Z',
};
const DATA = {
  listPayoutEntitlements: page([ENT]),
  listPayouts: page([PAYOUT_ROW]),
};

describe('versements : actions', () => {
  test('lot demandé : 202 en bandeau d’attente, montant rendu, jamais de succès', async () => {
    routeGet(mockGet, DATA);
    mockPost.mockResolvedValue({
      approval_request_id: BATCH,
      status: 'PENDING',
      payload: {
        lines: [
          {
            beneficiary_party_id: ORGANIZER_ID,
            amount: 123456,
            currency: 'XOF',
            method: 'CASH',
          },
        ],
      },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Demander un lot' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Moyen' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Espèces' }));
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer pour approbation' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [op, params, body] = mockPost.mock.calls[0]!;
    expect(op).toBe('requestPayoutBatch');
    expect(params).toEqual({ ledger_id: expect.any(String) });
    expect(body).toEqual({
      lines: [
        {
          beneficiary_party_id: ORGANIZER_ID,
          amount: 400000,
          currency: 'XOF',
          method: 'CASH',
        },
      ],
    });
    const banner = (await screen.findByText(/Lot soumis/)).closest('[role="status"]')!;
    expect(banner).toHaveTextContent("en attente d'approbation");
    // Montant lu de la réponse (123 456), pas celui de la saisie.
    expect(banner).toHaveTextContent(/123\s456\sFCFA/);
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${BATCH}`,
    );
    expect(screen.queryByText(/versé|succès/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('confirmation : corps exact (payé) et (échoué)', async () => {
    routeGet(mockGet, DATA);
    mockPost.mockResolvedValue({ ...PAYOUT_ROW, status: 'CONFIRMED' });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Confirmer le virement' }));
    await userEvent.type(screen.getByLabelText('Référence externe'), 'WAVE-42');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0]!.slice(0, 3)).toEqual([
      'confirmPayout',
      { payout_id: PAYOUT },
      { outcome: 'CONFIRMED', external_reference: 'WAVE-42' },
    ]);
    expect(await screen.findByText('Résultat enregistré.')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Confirmer le virement' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Résultat' }));
    await userEvent.click(
      await within(screen.getByRole('listbox')).findByRole('option', { name: 'Échoué' }),
    );
    await userEvent.type(screen.getByLabelText(/Motif d'échec/), 'Numéro invalide');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1]![2]).toEqual({
      outcome: 'FAILED',
      failure_reason: 'Numéro invalide',
    });
  });

  test('confirmation : 409 expliqué', async () => {
    routeGet(mockGet, DATA);
    mockPost.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Confirmer le virement' }));
    await userEvent.type(screen.getByLabelText('Référence externe'), 'X');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Ce versement a déjà un résultat.')).toBeInTheDocument();
  });

  test('export lancé : fetch du lot, sans corps', async () => {
    routeGet(mockGet, DATA);
    const blob = new Blob(['a,b\n'], { type: 'text/csv' });
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      blob: async () => blob,
      headers: new Headers({ 'Content-Disposition': 'attachment; filename="lot.csv"' }),
    });
    (globalThis as { fetch: unknown }).fetch = fetchMock;
    Object.assign(URL, { createObjectURL: jest.fn(() => 'blob:x'), revokeObjectURL: jest.fn() });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le lot' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const url = String(fetchMock.mock.calls[0]![0]);
    expect(url).toContain('/api/bff/exportPayoutBatch');
    expect(url).toContain(`approval_request_id=${BATCH}`);
    expect(await screen.findByText(/lot\.csv/)).toBeInTheDocument();
  });

  test('droits sur plusieurs pages : le bénéficiaire de la page 2 est connu, le rôle jugé sur tout', async () => {
    const OTHER = '99999999-9999-4999-8999-999999999999';
    routeGet(mockGet, {
      listPayoutEntitlements: (p: Record<string, unknown> | undefined) =>
        p?.cursor === 'c2'
          ? page([ENT])
          : page([{ ...ENT, party_id: OTHER, party_kind: 'MERCHANT' }], {
              next_cursor: 'c2',
              has_more: true,
            }),
      listPayouts: page([PAYOUT_ROW]),
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Exporter le lot' })).toBeEnabled(),
    );
    expect(mockGet).toHaveBeenCalledWith(
      'listPayoutEntitlements',
      expect.objectContaining({ cursor: 'c2' }),
    );
  });

  test('filtre de statut : le rôle du lot se juge sur tous ses versements, filtrés ou non', async () => {
    const OPERATOR_PARTY = '88888888-8888-4888-8888-888888888888';
    const SIBLING = {
      ...PAYOUT_ROW,
      payout_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      beneficiary_party_id: OPERATOR_PARTY,
      status: 'CONFIRMED',
    };
    routeGet(mockGet, {
      listPayoutEntitlements: page([
        ENT,
        { ...ENT, party_id: OPERATOR_PARTY, party_kind: 'OPERATOR' },
      ]),
      // Le filtre `status=INITIATED` ne rend que la ligne de l'organisateur ; le lot compte aussi le prestataire.
      listPayouts: (p: Record<string, unknown> | undefined) =>
        page(p?.status === 'INITIATED' ? [PAYOUT_ROW] : [PAYOUT_ROW, SIBLING]),
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.selectOptions(await screen.findByLabelText('Statut'), 'INITIATED');
    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith(
        'listPayouts',
        expect.objectContaining({ status: 'INITIATED' }),
      ),
    );
    const buttons = await screen.findAllByRole('button', { name: 'Exporter le lot' });
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toBeDisabled();
  });

  test('aucun style en ligne dans l’onglet et la fenêtre de lot', async () => {
    routeGet(mockGet, DATA);
    const { container } = renderWithShell(<FinancePage eventId={EVENT_ID} />, {
      roles: ['OPERATOR_ADMIN'],
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Demander un lot' }));
    expect(container.querySelector('[style]')).toBeNull();
    expect(document.body.querySelector('[style]')).toBeNull();
  });
});

describe('SUP-09 fermeture de caisse', () => {
  const session = (over: Record<string, unknown> = {}) => ({
    cash_session_id: CS,
    cash_account_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    device_id: null,
    status: 'OPEN',
    opened_by: '88888888-8888-4888-8888-888888888888',
    opened_at: '2026-12-12T20:00:00Z',
    closed_at: null,
    closed_by: null,
    counted_amount: null,
    expected_amount: null,
    difference: null,
    cash_close_transaction_id: null,
    cash_diff_anomaly_id: null,
    last_count: {
      counted_amount: 9000,
      counted_at: '2026-12-13T00:00:00Z',
      counted_by: '77777777-7777-4777-8777-777777777777',
    },
    ...over,
  });
  const renderPage = (roles: Array<'SUPERVISOR' | 'ORGANIZER_ADMIN'> = ['SUPERVISOR']) => {
    routeGet(mockGet, { getCashSession: session() });
    return renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, { roles });
  };

  test('fermeture sans saisie : corps vide, écart lu de la réponse (même incohérente)', async () => {
    renderPage();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer la session' }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    mockPost.mockResolvedValue(
      session({
        status: 'CLOSED',
        closed_at: '2026-12-13T01:00:00Z',
        counted_amount: 9000,
        expected_amount: 10000,
        difference: -777, // incohérent à dessein : jamais recalculé (9000 − 10000 = −1000)
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la fermeture' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0]!.slice(0, 3)).toEqual([
      'closeCashSession',
      { cash_session_id: CS },
      undefined,
    ]);
    expect(await screen.findByText(/−777\sFCFA/)).toBeInTheDocument();
    expect(screen.queryByText(/−1\s000\sFCFA/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fermer la session' })).not.toBeInTheDocument();
  });

  test('409 : session non comptée ou déjà fermée', async () => {
    renderPage();
    mockPost.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer la session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la fermeture' }));
    expect(
      await screen.findByText(
        'Session non comptée, déjà fermée, ou opérations ajoutées depuis le comptage. Si elle est encore ouverte, recomptez la caisse puis fermez.',
      ),
    ).toBeInTheDocument();
  });

  test('403 : le superviseur ne doit pas avoir compté', async () => {
    renderPage();
    mockPost.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer la session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la fermeture' }));
    expect(
      await screen.findByText('Le superviseur qui ferme ne doit pas avoir compté.'),
    ).toBeInTheDocument();
  });

  test('rôle sans droit de fermeture : pas de bouton', async () => {
    renderPage(['ORGANIZER_ADMIN']);
    await screen.findByText('Détail de la session');
    expect(screen.queryByRole('button', { name: 'Fermer la session' })).not.toBeInTheDocument();
  });

  test('session ouverte sans comptage : dit que le comptage se fait au terminal', async () => {
    routeGet(mockGet, { getCashSession: session({ last_count: null }) });
    renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, {
      roles: ['SUPERVISOR'],
    });
    expect(await screen.findByText(/Comptez d’abord la caisse au terminal/)).toBeInTheDocument();
  });

  test('session non comptée ou déjà fermée : pas de bouton', async () => {
    routeGet(mockGet, { getCashSession: session({ last_count: null }) });
    renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, {
      roles: ['SUPERVISOR'],
    });
    await screen.findByText('Détail de la session');
    expect(screen.queryByRole('button', { name: 'Fermer la session' })).not.toBeInTheDocument();
  });
});

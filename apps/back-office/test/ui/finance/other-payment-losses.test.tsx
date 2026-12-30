// Mission PE (ADR-477) : voie de perte dite par le serveur, perte groupée, pertes en vigueur et annulation à deux.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PayloadSummary } from '@/features/approvals/payload-summary';
import { ReconciliationTab } from '@/features/finance/reconciliation-tab';
import type { FinanceEvent } from '@/features/finance/use-finance-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from './support';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PAY_1 = 'a1111111-1111-4111-8111-111111111111';
const PAY_2 = 'a2222222-2222-4222-8222-222222222222';
const SESSION = 'd1111111-1111-4111-8111-111111111111';
const LOSS = 'e1111111-1111-4111-8111-111111111111';
const APPROVAL = 'b1111111-1111-4111-8111-111111111111';

const gap = (over: Record<string, unknown> = {}) => ({
  other_payment_id: PAY_1,
  ledger_id: LEDGER_ID,
  tx_id: 'c1111111-1111-4111-8111-111111111111',
  other_method: 'WAVE',
  amount: 25000,
  created_at: '2026-12-12T21:00:00Z',
  cash_session_id: SESSION,
  ...over,
});
const grouped = gap({ loss_mode: 'GROUP', loss_max_amount: 40000, remaining_count: 2 });
const loss = {
  loss_transaction_id: LOSS,
  kind: 'GROUP',
  amount: 40000,
  other_method: 'WAVE',
  cash_session_id: SESSION,
  reason: 'Jamais arrivés',
  created_at: '2026-12-13T10:00:00Z',
  purchases: [
    { other_payment_id: PAY_1, amount: 25000, created_at: '2026-12-12T21:00:00Z' },
    { other_payment_id: PAY_2, amount: 15000, created_at: '2026-12-12T22:00:00Z' },
  ],
};

function show(
  gaps: unknown[],
  losses: unknown[] | ApiFailure = [],
  { role = 'ORGANIZER_ADMIN', status = 'LIVE' } = {},
) {
  routeGet(get, {
    getLedgerReconciliation: { data: [] },
    listStatementLines: page([]),
    listOtherPaymentGaps: page(gaps),
    listOtherPaymentLosses: losses instanceof ApiFailure ? losses : page(losses),
  });
  return renderWithShell(
    <ReconciliationTab event={{ ...EVENT, status } as unknown as FinanceEvent} />,
    { roles: [role as 'ORGANIZER_ADMIN'] },
  );
}

const reasonBox = () =>
  within(screen.getByRole('dialog')).getByLabelText('Motif (une seule ligne)');
const sendButton = () => screen.getByRole('button', { name: 'Envoyer la demande' });
const type = (value: string) => fireEvent.change(reasonBox(), { target: { value } });

beforeEach(() => jest.clearAllMocks());

describe('voie de perte dite par le serveur', () => {
  it('GROUP : seul le bouton groupé ; NONE : une phrase, aucun bouton', async () => {
    show([grouped, gap({ other_payment_id: PAY_2, loss_mode: 'NONE', loss_max_amount: 0 })]);
    expect(
      await screen.findByRole('button', { name: /^Demander une perte groupée/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Aucune perte possible pour l'instant/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Demander une perte/ })).toHaveLength(1);
  });

  it('SINGLE : montant prérempli au maximum du serveur, qui ne se dépasse pas', async () => {
    show([gap({ loss_mode: 'SINGLE', loss_max_amount: 10000, remaining_count: 1 })]);
    await userEvent.click(await screen.findByRole('button', { name: /^Demander une perte \(/ }));
    const amount = screen.getByLabelText('Montant de la perte (XOF)');
    expect(amount).toHaveValue('10000');
    fireEvent.change(amount, { target: { value: '20000' } });
    await userEvent.click(sendButton());
    expect(screen.getByText(/ne peut pas dépasser 10/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('perte groupée', () => {
  async function openGroup() {
    show([grouped]);
    await userEvent.click(
      await screen.findByRole('button', { name: /^Demander une perte groupée/ }),
    );
    return screen.getByRole('dialog');
  }

  it('montant et nombre affichés, motif seul saisi et envoyé ; double clic : une demande', async () => {
    post.mockReturnValue(new Promise(() => undefined));
    const dialog = await openGroup();
    expect(dialog).toHaveTextContent(/Nombre d'achats\s*2/);
    expect(dialog).toHaveTextContent(/40\s000/);
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(1);
    type('  Jamais arrivés  ');
    const button = sendButton();
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.submit(button.closest('form')!);
    expect(post).toHaveBeenCalledTimes(1);
    const [op, params, body, opts] = post.mock.calls[0]!;
    expect(op).toBe('requestOtherPaymentGroupLoss');
    expect(params).toEqual({ ledger_id: LEDGER_ID });
    expect(body).toEqual({
      cash_session_id: SESSION,
      other_method: 'WAVE',
      reason: 'Jamais arrivés',
    });
    expect(opts.idempotencyKey).toEqual(expect.any(String));
  });

  it('202 : une seconde personne doit approuver', async () => {
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    await openGroup();
    type('Jamais arrivés');
    await userEvent.click(sendButton());
    expect(await screen.findByRole('status')).toHaveTextContent(/une autre personne/);
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('motif trop court : message, aucun appel', async () => {
    await openGroup();
    type('ab');
    await userEvent.click(sendButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(/motif de 3 à 500/);
    expect(post).not.toHaveBeenCalled();
  });

  it.each([
    [409, /les achats ou le montant ont changé.*refaites la demande/],
    [422, /vérifiez le motif/],
  ])('%s : phrase et action, sans code', async (status, message) => {
    post.mockRejectedValue(new ApiFailure({ status, code: 'CONFLICT_STATE' }));
    await openGroup();
    const reads = () => get.mock.calls.filter(([op]) => op === 'listOtherPaymentGaps').length;
    const before = reads();
    type('Jamais arrivés');
    await userEvent.click(sendButton());
    expect(await screen.findByTestId('write-failure')).toHaveTextContent(message);
    expect(screen.getByRole('dialog')).not.toHaveTextContent('CONFLICT_STATE');
    if (status === 409) await waitFor(() => expect(reads()).toBeGreaterThan(before));
    else expect(reads()).toBe(before);
  });
});

describe('pertes en vigueur', () => {
  it('tableau : type, achats couverts, motif ; annulation de la perte entière', async () => {
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    show([], [loss]);
    expect(await screen.findByRole('cell', { name: 'Groupée' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Jamais arrivés' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
    await userEvent.click(screen.getByRole('button', { name: /^Annuler la perte/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/La perte entière est annulée.*redeviennent des écarts/);
    type('Argent arrivé');
    fireEvent.click(sendButton());
    fireEvent.submit(dialog.querySelector('form')!);
    expect(await screen.findByRole('status')).toHaveTextContent(/une autre personne/);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]!.slice(0, 3)).toEqual([
      'requestOtherPaymentLossCancellation',
      { ledger_id: LEDGER_ID, loss_transaction_id: LOSS },
      { reason: 'Argent arrivé' },
    ]);
  });

  it('409 à l’annulation : phrase et action', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    show([], [loss]);
    await userEvent.click(await screen.findByRole('button', { name: /^Annuler la perte/ }));
    type('Argent arrivé');
    await userEvent.click(sendButton());
    expect(await screen.findByTestId('write-failure')).toHaveTextContent(/déjà annulée/);
  });

  it('événement en règlement : la liste se lit, aucun bouton', async () => {
    show([], [loss], { status: 'SETTLING' });
    expect(await screen.findByRole('cell', { name: 'Groupée' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Annuler la perte/ })).toBeNull();
    expect(screen.getByText(/seulement pendant l'événement ou le rapprochement/)).toBeVisible();
  });

  it('serveur sans cette lecture (404) : ni tableau ni erreur', async () => {
    show([gap()], new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    expect(await screen.findByRole('button', { name: /^Demander une perte \(/ })).toBeVisible();
    await waitFor(() => expect(screen.queryByText('Pertes en vigueur')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each(['CASHIER', 'SUPERVISOR'])('%s : ni lecture ni bouton', async (role) => {
    show([grouped], [loss], { role });
    await screen.findByText(/Rapprochement par compte/);
    expect(screen.queryByText('Pertes en vigueur')).toBeNull();
    expect(screen.queryByRole('button', { name: /perte/ })).toBeNull();
    expect(get).not.toHaveBeenCalledWith('listOtherPaymentLosses', expect.anything());
  });
});

describe('détail d’une demande groupée', () => {
  it('montant et nombre d’achats, libellés traduits', () => {
    get.mockResolvedValue({ ...EVENT });
    renderWithShell(
      <PayloadSummary
        action="OTHER_PAYMENT_GROUP_LOSS"
        payload={{
          cash_session_id: SESSION,
          other_method: 'WAVE',
          amount: 40000,
          other_payment_ids: [PAY_1, PAY_2],
          reason: 'Jamais arrivés',
        }}
      />,
      { roles: ['ORGANIZER_ADMIN'] },
    );
    const row = (label: string) => screen.getByText(label, { selector: 'dt' }).nextSibling;
    expect(row("Nombre d'achats")).toHaveTextContent(/^2$/);
    expect(row('Moyen « Autre »')).toHaveTextContent('Wave');
    expect(row('Session de caisse')).toHaveTextContent('d1111111');
  });
});

describe('refus : liste relue et phrase juste', () => {
  const rows = (gaps: unknown[]) => ({
    getLedgerReconciliation: { data: [] },
    listStatementLines: page([]),
    listOtherPaymentGaps: page(gaps),
    listOtherPaymentLosses: page([]),
  });

  it('perte simple refusée : le nombre d’achats restants est affiché (SPEC §11.3)', async () => {
    show([gap({ loss_mode: 'SINGLE', loss_max_amount: 25000, remaining_count: 1 })]);
    await userEvent.click(await screen.findByRole('button', { name: /^Demander une perte \(/ }));
    routeGet(get, rows([{ ...grouped, remaining_count: 3 }]));
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    type('Jamais arrivé');
    await userEvent.click(sendButton());
    expect(
      await screen.findByText(/Achats restant à justifier, celui-ci compris : 3\./),
    ).toBeInTheDocument();
  });

  it('perte groupée refusée : le dialogue montre le nouveau nombre', async () => {
    show([grouped]);
    await userEvent.click(
      await screen.findByRole('button', { name: /^Demander une perte groupée/ }),
    );
    const count = () =>
      within(screen.getByRole('dialog')).getByText("Nombre d'achats").nextElementSibling;
    expect(count()).toHaveTextContent('2');
    routeGet(get, rows([{ ...grouped, remaining_count: 3 }]));
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    type('Jamais arrivés');
    await userEvent.click(sendButton());
    await waitFor(() => expect(count()).toHaveTextContent('3'));
  });

  it('premier envoi encore en traitement : pas une phrase de refus', async () => {
    show([grouped]);
    await userEvent.click(
      await screen.findByRole('button', { name: /^Demander une perte groupée/ }),
    );
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'IDEMPOTENCY_KEY_IN_PROGRESS' }));
    type('Jamais arrivés');
    await userEvent.click(sendButton());
    expect(await screen.findByText(/déjà en cours de traitement/)).toBeInTheDocument();
    expect(screen.queryByText(/La demande est refusée/)).not.toBeInTheDocument();
  });
});

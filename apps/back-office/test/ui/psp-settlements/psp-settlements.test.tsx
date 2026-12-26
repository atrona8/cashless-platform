// PLT-13 (ADR-429) : virements des PSP vers la banque. Demande en deux étapes, approbation par un autre
// administrateur, motif d'échec lu avec une connexion récente.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { PspSettlementsScreen } from '@/features/psp-settlements/psp-settlements-screen';
import { makeProfile, renderWithShell, DEMO_OPERATOR_ID } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from '../finance/support';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ME = makeProfile().user_id;
const OTHER = '99999999-9999-4999-8999-999999999999';
const PLT = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;

const settlement = (over: Record<string, unknown> = {}) => ({
  approval_request_id: 'ar-1',
  status: 'PENDING',
  channel: 'WAVE',
  amount: 60000,
  currency: 'XOF',
  bank_reference: 'VIR-0042',
  requested_by: OTHER,
  requested_at: new Date().toISOString(),
  decided_by: null,
  decided_at: null,
  transaction_id: null,
  ...over,
});

const serve = (rows: object[] = [], extra: Record<string, unknown> = {}) =>
  routeGet(get, {
    listOperators: page([{ operator_id: DEMO_OPERATOR_ID, legal_name: 'Presta SA' }]),
    listEvents: page([EVENT]),
    getPlatformCashPosition: {
      currency: 'XOF',
      total: 75000,
      events: [
        {
          event_id: EVENT.event_id,
          ledger_id: LEDGER_ID,
          operator_id: DEMO_OPERATOR_ID,
          accounts: [
            { account_code: 'A-BANQUE', balance: 0 },
            { account_code: 'A-PSP-WAVE', balance: 75000 },
          ],
        },
      ],
    },
    listPspSettlements: page(rows),
    ...extra,
  });

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

async function open(): Promise<void> {
  renderWithShell(<PspSettlementsScreen />, PLT);
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Presta SA' }));
  await userEvent.click(await screen.findByRole('combobox', { name: 'Événement' }));
  await userEvent.click(await screen.findByRole('option', { name: EVENT.name }));
}

async function fillRequest(amount: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: 'Demander un virement' }));
  const panel = screen.getByRole('dialog');
  await userEvent.click(within(panel).getByRole('combobox', { name: 'PSP' }));
  await userEvent.click(await within(panel).findByRole('option', { name: /Wave/ }));
  await userEvent.type(within(panel).getByLabelText('Montant net (XOF)'), amount);
  await userEvent.type(within(panel).getByLabelText(/Référence du virement/), '  VIR-0042 ');
  return panel;
}

test('soldes de chaque PSP, tels que rendus ; la banque n’en est pas un', async () => {
  serve();
  await open();
  expect(await screen.findByText(/75\s000\sFCFA/)).toBeInTheDocument();
  expect(screen.queryByText(/^0\sFCFA$/)).not.toBeInTheDocument();
  expect(await screen.findByText('Aucun virement.')).toBeInTheDocument();
});

test('événement ni en cours ni en rapprochement : avertissement', async () => {
  serve([], { listEvents: page([{ ...EVENT, status: 'CLOSED' }]) });
  await open();
  expect(await screen.findByText(/son exécution échouera/)).toBeInTheDocument();
});

test('demande : rien ne part avant la confirmation, qui répète le montant', async () => {
  serve();
  post.mockResolvedValue({ approval_request_id: 'ar-9', status: 'PENDING' });
  await open();
  const panel = await fillRequest('60000');
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  expect(post).not.toHaveBeenCalled();
  expect(within(panel).getByText(/enregistrement d'un virement de 60\s000\sFCFA/)).toBeVisible();
  await userEvent.click(
    within(panel).getByRole('button', { name: /Confirmer la demande de 60\s000/ }),
  );
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith(
    'requestPspSettlement',
    { ledger_id: LEDGER_ID },
    { channel: 'WAVE', amount: 60000, bank_reference: 'VIR-0042' },
    { idempotencyKey: expect.any(String) },
  );
  expect(await screen.findByText("Demande en attente d'approbation")).toBeInTheDocument();
});

test('double clic : une seule demande ; le second clic sur « Vérifier » ne confirme rien', async () => {
  serve();
  post.mockImplementation(() => new Promise(() => undefined));
  await open();
  const panel = await fillRequest('100');
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  const send = within(panel).getByRole('button', { name: /Confirmer la demande/ });
  fireEvent.click(send, { detail: 2 });
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(send, { detail: 1 });
  fireEvent.click(send, { detail: 1 });
  expect(post).toHaveBeenCalledTimes(1);
});

test('montant au-delà du solde : averti, la demande reste possible (le serveur juge)', async () => {
  serve();
  await open();
  const panel = await fillRequest('80000');
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  expect(within(panel).getByText(/dépasse le solde affiché du PSP/)).toBeVisible();
  expect(within(panel).getByRole('button', { name: /Confirmer la demande/ })).toBeEnabled();
});

test.each([
  [409, 'CONFLICT_STATE', /déjà enregistrée pour ce PSP/],
  [422, 'VALIDATION_FAILED', /Demande refusée/],
])('refus %s de la demande : message', async (status, code, message) => {
  serve();
  post.mockRejectedValue(new ApiFailure({ status, code }));
  await open();
  const panel = await fillRequest('100');
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  await userEvent.click(within(panel).getByRole('button', { name: /Confirmer la demande/ }));
  expect(await within(panel).findByText(message)).toBeInTheDocument();
});

test('401 REAUTH_REQUIRED à la demande : invite de reconnexion', async () => {
  serve();
  post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
  window.open = jest.fn();
  await open();
  const panel = await fillRequest('100');
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  await userEvent.click(within(panel).getByRole('button', { name: /Confirmer la demande/ }));
  expect(await within(panel).findByRole('alert')).toBeInTheDocument();
  expect(window.open).toHaveBeenCalled();
});

test('l’auteur ne voit pas le bouton d’approbation', async () => {
  serve([settlement({ requested_by: ME })]);
  await open();
  expect(await screen.findByText("En attente d'un autre administrateur")).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Approuver' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Refuser' })).not.toBeInTheDocument();
});

test('demande échue (24 h) : aucune décision offerte', async () => {
  serve([settlement({ requested_at: '2026-01-01T00:00:00Z' })]);
  await open();
  expect(await screen.findByRole('link', { name: 'Détail' })).toHaveAttribute(
    'href',
    '/fr/approvals/ar-1',
  );
  expect(screen.queryByRole('button', { name: 'Approuver' })).not.toBeInTheDocument();
});

test.each([
  ['EXECUTED', null, /enregistré au grand livre/],
  ['FAILED', 'Montant supérieur au solde du PSP', /a échoué.*supérieur au solde/],
])('approbation : montant répété, issue %s annoncée', async (status, reason, message) => {
  serve([settlement()]);
  post.mockResolvedValue({ approval_request_id: 'ar-1', status, failure_reason: reason });
  await open();
  await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('heading')).toHaveTextContent(/60\s000\sFCFA/);
  await userEvent.click(within(dialog).getByRole('button', { name: /Approuver 60\s000/ }));
  expect(post).toHaveBeenCalledWith(
    'approveApprovalRequest',
    { approval_request_id: 'ar-1' },
    {},
    { idempotencyKey: expect.any(String) },
  );
  expect(await screen.findByText(message)).toBeInTheDocument();
});

test('refus du serveur à l’approbation (403) : affiché dans le dialogue', async () => {
  serve([settlement()]);
  post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
  await open();
  await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: /Approuver 60/ }));
  await waitFor(() => expect(within(dialog).getByRole('alert')).toBeInTheDocument());
});

test('motif d’échec : lu à la demande ; reconnexion si le serveur l’exige', async () => {
  serve([settlement({ status: 'FAILED' })], {
    getApprovalRequest: new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }),
  });
  window.open = jest.fn();
  await open();
  const reason = await screen.findByRole('button', { name: 'Voir le motif' });
  expect(get.mock.calls.some((c) => c[0] === 'getApprovalRequest')).toBe(false);
  await userEvent.click(reason);
  await userEvent.click(await screen.findByRole('button', { name: /authentifier/i }));
  expect(window.open).toHaveBeenCalled();
});

test('hors de la plateforme : écran refusé, aucun appel', () => {
  renderWithShell(<PspSettlementsScreen />, { roles: ['OPERATOR_ADMIN'] });
  expect(get).not.toHaveBeenCalled();
});

test('fiche de la demande : connexion récente proposée, montant dans la devise de la position', async () => {
  get.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
  const first = renderWithShell(<ApprovalDetail approvalRequestId="ar-1" />, PLT);
  expect(await screen.findByRole('button', { name: /authentifier/i })).toBeInTheDocument();
  first.unmount();
  serve([], {
    getPlatformCashPosition: { currency: 'EUR', total: 0, events: [] },
    getApprovalRequest: {
      approval_request_id: 'ar-1',
      action: 'PSP_SETTLEMENT',
      target_id: LEDGER_ID,
      payload: { ledger_id: LEDGER_ID, channel: 'WAVE', amount: 6000050, bank_reference: 'V' },
      requested_by: OTHER,
      requested_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      status: 'PENDING',
    },
  });
  renderWithShell(<ApprovalDetail approvalRequestId="ar-1" />, PLT);
  expect((await screen.findAllByText(/60\s000,50\s€/)).length).toBeGreaterThan(0);
});

/** Fin de la reconnexion, telle que la page `/auth/reauth/done` l'annonce. */
const reauthDone = () =>
  act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });
const reauthRequired = new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' });
const sent = () => post.mock.calls.map((c) => [c[2], c[3].idempotencyKey]);

async function confirmExpired(): Promise<HTMLElement> {
  window.open = jest.fn();
  await open();
  const panel = await fillRequest('100');
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  await userEvent.click(within(panel).getByRole('button', { name: /Confirmer la demande/ }));
  await within(panel).findByRole('alert');
  return panel;
}

test('reconnexion sans modification : le corps confirmé repart, sous la même clé', async () => {
  serve();
  post.mockRejectedValueOnce(reauthRequired);
  post.mockResolvedValue({ approval_request_id: 'ar-9', status: 'PENDING' });
  await confirmExpired();
  await reauthDone();
  expect(post).toHaveBeenCalledTimes(2);
  expect(sent()[1]).toEqual(sent()[0]);
});

test('reconnexion après « Modifier » : rien ne part sans nouvelle confirmation, ni sous l’ancienne clé', async () => {
  serve();
  post.mockRejectedValueOnce(reauthRequired);
  post.mockResolvedValue({ approval_request_id: 'ar-9', status: 'PENDING' });
  const panel = await confirmExpired();
  await userEvent.click(within(panel).getByRole('button', { name: 'Modifier' }));
  expect(within(panel).queryByRole('alert', { name: /identité/ })).not.toBeInTheDocument();
  expect(within(panel).queryByRole('button', { name: /authentifier/i })).not.toBeInTheDocument();
  const amount = within(panel).getByLabelText('Montant net (XOF)');
  await userEvent.clear(amount);
  await userEvent.type(amount, '9999');
  await reauthDone();
  expect(post).toHaveBeenCalledTimes(1);
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  await reauthDone();
  expect(post).toHaveBeenCalledTimes(1);
  await userEvent.click(
    within(panel).getByRole('button', { name: /Confirmer la demande de 9\s999/ }),
  );
  expect(post).toHaveBeenCalledTimes(2);
  expect(sent()[1]![0]).toMatchObject({ amount: 9999 });
  expect(sent()[1]![1]).not.toBe(sent()[0]![1]);
});

test('décision : la note modifiée pendant la reconnexion ne part pas sans nouvelle confirmation', async () => {
  serve([settlement()]);
  window.open = jest.fn();
  post.mockRejectedValueOnce(reauthRequired);
  post.mockResolvedValue({ approval_request_id: 'ar-1', status: 'EXECUTED' });
  await open();
  await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: /Approuver 60/ }));
  await within(dialog).findByRole('button', { name: /authentifier/i });
  await userEvent.type(within(dialog).getByRole('textbox'), 'autre note');
  await reauthDone();
  expect(post).toHaveBeenCalledTimes(1);
  await userEvent.click(within(dialog).getByRole('button', { name: /Approuver 60/ }));
  expect(post).toHaveBeenCalledTimes(2);
  expect(sent()[1]![0]).toEqual({ note: 'autre note' });
  expect(sent()[1]![1]).not.toBe(sent()[0]![1]);
});

test.each([
  ['IDEMPOTENCY_KEY_IN_PROGRESS', /déjà en cours de traitement/],
  ['IDEMPOTENCY_KEY_REUSED', /contenu différent/],
])('409 %s : le texte du conflit d’envoi, pas celui de la référence', async (code, message) => {
  serve();
  post.mockRejectedValue(new ApiFailure({ status: 409, code }));
  await open();
  const panel = await fillRequest('100');
  await userEvent.click(within(panel).getByRole('button', { name: 'Vérifier' }));
  await userEvent.click(within(panel).getByRole('button', { name: /Confirmer la demande/ }));
  expect(await within(panel).findByText(message)).toBeInTheDocument();
  expect(within(panel).queryByText(/déjà enregistrée pour ce PSP/)).not.toBeInTheDocument();
});

test('filtre de statut : le statut choisi part dans la lecture, « Tous » n’en envoie aucun', async () => {
  serve();
  await open();
  const reads = () => get.mock.calls.filter((c) => c[0] === 'listPspSettlements').map((c) => c[1]);
  const select = await screen.findByRole('combobox', { name: 'Statut' });
  await waitFor(() => expect(reads().length).toBeGreaterThan(0));
  expect(reads()[0]!.status).toBeUndefined();
  await userEvent.selectOptions(select, 'FAILED');
  await waitFor(() => expect(reads().at(-1)).toMatchObject({ status: 'FAILED' }));
  await userEvent.selectOptions(select, '');
  expect((select as HTMLSelectElement).value).toBe('');
});

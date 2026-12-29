// Mission AL, lot WP09 (FR-006, ADR-433, ADR-444) : demander la résolution d'une anomalie. Montants et
// parties débitées viennent du serveur ; l'action n'est offerte qu'à l'administrateur du prestataire.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { AnomalyDetail } from '@/features/anomalies/anomaly-detail';
import { AnomaliesList } from '@/features/anomalies/anomalies-list';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ID = 'c1111111-1111-4111-8111-aaaaaaaaaaaa';
const REQUEST = 'd1111111-1111-4111-8111-aaaaaaaaaaaa';
const EVENT = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const DEVICE = 'bbbbbbbb-1111-4111-8111-aaaaaaaaaaaa';
const ME = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const ASK = 'Demander la résolution';

const row = (over: Record<string, unknown> = {}) => ({
  anomaly_id: ID,
  kind: 'OFFLINE_SHORTFALL',
  status: 'OPEN',
  event_id: EVENT,
  created_at: '2026-12-04T10:00:00Z',
  amount: 3000,
  currency: 'XOF',
  media_id: null,
  device_id: DEVICE,
  transaction_id: null,
  classifiable: false,
  resolvable: true,
  ...over,
});
const resolution = (over: Record<string, unknown> = {}) => ({
  approval_request_id: REQUEST,
  amount: 9000,
  debits: [
    { party: 'WALLET', amount: 0 },
    { party: 'ORGANIZER', amount: 9000 },
  ],
  requested_by: ME,
  approved_by: null,
  transaction_id: null,
  ...over,
});

let anomaly = row();
let providedBy = 'OPERATOR';
let failed: unknown[] = [];

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  anomaly = row();
  providedBy = 'OPERATOR';
  failed = [];
  get.mockImplementation(async (op: string, params?: { status?: string }) => {
    if (op === 'listAnomalies') return { data: [anomaly], next_cursor: null, has_more: false };
    if (op === 'getDevice') return { device_id: DEVICE, provided_by: providedBy, serial: 'T-1' };
    if (op === 'listApprovalRequests')
      return {
        data: failed.filter((r) => (r as { status: string }).status === params?.status),
        next_cursor: null,
        has_more: false,
      };
    return {};
  });
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

const show = (role: 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' = 'OPERATOR_ADMIN') =>
  renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: [role] });

async function openDialog(): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: ASK }));
  return screen.getByRole('dialog');
}
const fill = async (dialog: HTMLElement, text = 'Tickets vérifiés') =>
  userEvent.type(within(dialog).getByLabelText('Motif (obligatoire)'), text);
const send = (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Envoyer la demande' }));

test('demande : motif obligatoire, aucun montant saisi ni envoyé, puis attente et parties', async () => {
  post.mockImplementation(async () => {
    anomaly = row({
      resolution: resolution({ amount: 3000, debits: [{ party: 'ORGANIZER', amount: 3000 }] }),
    });
    return { approval_request_id: REQUEST };
  });
  show();
  const dialog = await openDialog();
  expect(dialog.textContent).toMatch(/3\s000\sFCFA/);
  expect(dialog.textContent).toMatch(/seul administrateur/);
  expect(within(dialog).queryByRole('spinbutton')).toBeNull();
  expect(within(dialog).getAllByRole('textbox')).toHaveLength(1);
  await send(dialog);
  expect(post).not.toHaveBeenCalled();
  await fill(dialog);
  await send(dialog);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(post.mock.calls[0]!.slice(0, 3)).toEqual([
    'requestAnomalyResolution',
    { anomaly_id: ID },
    { reason: 'Tickets vérifiés' },
  ]);
  expect(await screen.findByText(/une autre personne doit valider/i)).toBeInTheDocument();
  expect(screen.getByText(/seul administrateur/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
    'href',
    `/fr/approvals/${REQUEST}`,
  );
  expect(screen.getByText('À la charge de l’organisateur')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: ASK })).toBeNull();
});

test('double clic sur l’envoi : une seule demande', async () => {
  let done: (v: unknown) => void = () => undefined;
  post.mockImplementation(() => new Promise((resolve) => (done = resolve)));
  show();
  const dialog = await openDialog();
  await fill(dialog);
  await userEvent.dblClick(within(dialog).getByRole('button', { name: 'Envoyer la demande' }));
  await act(async () => done({ approval_request_id: REQUEST }));
  expect(post).toHaveBeenCalledTimes(1);
});

test('demande en attente : part prise au festivalier à 0 montrée ; le valideur est renvoyé', async () => {
  anomaly = row({
    kind: 'LATE_OFFLINE_SYNC',
    amount: 9000,
    resolution: resolution({ requested_by: OTHER }),
  });
  show();
  const label = await screen.findByText('Pris au festivalier (son portefeuille)');
  expect(label.nextElementSibling?.textContent).toMatch(/^0\sFCFA$/);
  expect(screen.getByRole('link', { name: 'Ouvrir la demande pour la valider' })).toHaveAttribute(
    'href',
    `/fr/approvals/${REQUEST}`,
  );
  expect(screen.queryByRole('button', { name: ASK })).toBeNull();
});

test.each([
  ['organisateur', row()],
  ['organisateur, anomalie en attente', row({ resolution: resolution() })],
])('%s : aucune action ni lien de validation', async (_name, value) => {
  anomaly = value;
  show('ORGANIZER_ADMIN');
  expect(await screen.findByText('Manque hors ligne')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: ASK })).toBeNull();
  expect(screen.queryByRole('link', { name: /demande/ })).toBeNull();
});

test('non résolvable : pas de bouton, explication sans montant de plafond', async () => {
  anomaly = row({ kind: 'LATE_OFFLINE_SYNC', resolvable: false, amount: 60_000 });
  show();
  const note = await screen.findByText(/ne permet pas de résoudre/);
  expect(note.textContent).not.toMatch(/50\s?000/);
  expect(screen.queryByRole('button', { name: ASK })).toBeNull();
});

test.each([
  ['CASH_DIFF', 'OPEN'],
  ['OFFLINE_SHORTFALL', 'RESOLVED'],
])('%s %s : ni action ni explication', async (kind, status) => {
  anomaly = row({ kind, status, resolvable: false });
  show();
  await screen.findByRole('heading', { name: 'Anomalie' });
  await screen.findByText(/3\s000\sFCFA/);
  expect(screen.queryByRole('button', { name: ASK })).toBeNull();
  expect(screen.queryByText(/ne permet pas de résoudre/)).toBeNull();
});

test('vente tardive : avertissement de synchronisation avant la demande', async () => {
  anomaly = row({ kind: 'LATE_OFFLINE_SYNC' });
  show();
  const dialog = await openDialog();
  expect(dialog.textContent).toMatch(/entièrement synchronisé/);
  expect(dialog.textContent).toMatch(/annulation ne sera plus possible/);
  expect(within(dialog).queryByRole('checkbox')).toBeNull();
});

test.each(['OPERATOR', 'ORGANIZER', 'PLATFORM'])(
  'non conforme, terminal %s : pas de case « défaut du logiciel »',
  async (provider) => {
    anomaly = row({ kind: 'NON_COMPLIANT_OPERATION' });
    providedBy = provider;
    show();
    const dialog = await openDialog();
    await waitFor(() => expect(get).toHaveBeenCalledWith('getDevice', { device_id: DEVICE }));
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Envoyer la demande' })).toBeEnabled(),
    );
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    expect(dialog.textContent).not.toMatch(/entièrement synchronisé/);
  },
);

test('non conforme, terminal de commerçant : défaut du logiciel coché et envoyé', async () => {
  anomaly = row({ kind: 'NON_COMPLIANT_OPERATION' });
  providedBy = 'MERCHANT';
  post.mockResolvedValue({ approval_request_id: REQUEST });
  show();
  const dialog = await openDialog();
  const box = await within(dialog).findByRole('checkbox');
  expect(dialog.textContent).toMatch(/la perte reste au commerçant/);
  await userEvent.click(box);
  await fill(dialog);
  await send(dialog);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(post.mock.calls[0]![2]).toEqual({ reason: 'Tickets vérifiés', software_fault: true });
});

test('terminal illisible : envoi bloqué tant que le fournisseur est inconnu', async () => {
  anomaly = row({ kind: 'NON_COMPLIANT_OPERATION' });
  get.mockImplementation(async (op: string) => {
    if (op === 'getDevice') throw new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' });
    return { data: op === 'listAnomalies' ? [anomaly] : [], next_cursor: null, has_more: false };
  });
  show();
  const dialog = await openDialog();
  expect(await within(dialog).findByText(/fournisseur du terminal/)).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Envoyer la demande' })).toBeDisabled();
});

test.each([
  [{ status: 422, code: 'VALIDATION_FAILED', reason: 'ANOMALY_SETTLEMENT_CAP' }, /plafond/],
  [{ status: 422, code: 'VALIDATION_FAILED' }, /en l’état/],
  [{ status: 409, code: 'CONFLICT_STATE' }, /déjà en attente/],
  [{ status: 403, code: 'FORBIDDEN' }, /administrateur du prestataire/],
])('refus %o expliqué', async (init, text) => {
  post.mockRejectedValue(new ApiFailure({ ...init, detail: 'détail serveur' }));
  show();
  const dialog = await openDialog();
  await fill(dialog);
  await send(dialog);
  const alert = await within(dialog).findByTestId('write-failure');
  expect(alert.textContent).toMatch(text);
  expect(alert.textContent).not.toMatch(/\d{2}\s?000|détail serveur/);
});

test('401 : reconnexion demandée, puis reprise avec la même clé ; saisie modifiée : rien sans clic', async () => {
  jest.spyOn(window, 'open').mockReturnValue(null);
  post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
  post.mockResolvedValue({ approval_request_id: REQUEST });
  show();
  const dialog = await openDialog();
  await fill(dialog, 'A');
  await send(dialog);
  await within(dialog).findByRole('button', { name: 'Se réauthentifier' });
  await fill(dialog, 'B');
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });
  expect(post).toHaveBeenCalledTimes(1);
});

test('dernière demande en échec : signalée, à refaire', async () => {
  failed = [{ approval_request_id: REQUEST, target_id: ID, status: 'FAILED' }];
  show();
  expect(await screen.findByText(/a échoué : rien n’a été écrit/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: ASK })).toBeInTheDocument();
});

test.each(['LATE_OFFLINE_SYNC', 'NON_COMPLIANT_OPERATION'])(
  '%s résolue avec écriture : renvoi au relevé du commerçant',
  async (kind) => {
    anomaly = row({
      kind,
      status: 'RESOLVED',
      resolvable: false,
      resolution: resolution({ approved_by: OTHER, transaction_id: REQUEST }),
    });
    show();
    expect(await screen.findByText(/hors du système/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir les relevés' })).toHaveAttribute(
      'href',
      `/fr/finance/${EVENT}?tab=statement`,
    );
  },
);

test('close sans écriture : la perte reste au commerçant', async () => {
  anomaly = row({
    kind: 'NON_COMPLIANT_OPERATION',
    status: 'RESOLVED',
    resolvable: false,
    resolution: resolution({ debits: [], approved_by: OTHER }),
  });
  show();
  expect(await screen.findByText(/sans écriture/)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Ouvrir les relevés' })).toBeNull();
});

test('liste : « Résoudre » pour l’administrateur du prestataire seulement', async () => {
  renderWithShell(<AnomaliesList />, { roles: ['OPERATOR_ADMIN'] });
  expect(await screen.findByRole('link', { name: 'Résoudre' })).toHaveAttribute(
    'href',
    `/fr/anomalies/${ID}?eventId=${EVENT}`,
  );
});

test('liste : ni « Résoudre » ni attente pour l’organisateur', async () => {
  renderWithShell(<AnomaliesList />, { roles: ['ORGANIZER_ADMIN'] });
  await screen.findByText('Manque hors ligne', { selector: 'td, dd, span, div' });
  expect(screen.queryByRole('link', { name: 'Résoudre' })).toBeNull();
});

// Statut de l'anomalie × sort de la demande : seul ce que rend le serveur est présenté comme fait.
// Refusée, expirée et échouée ne sont pas rendues dans `resolution` (contrat).
const AMOUNT = 'Montant de la résolution';
const MOOT = /close autrement.*rien écrit.*ne pourra plus aboutir/;
const FAILED = /a échoué : rien n’a été écrit/;
const DONE = { approved_by: OTHER, transaction_id: REQUEST };
type Seen = { amount?: boolean; moot?: boolean; noEntry?: boolean; ask?: boolean; fail?: boolean };

test.each<[string, string, Record<string, unknown> | null, string | null, Seen]>([
  ['en attente', 'OPEN', {}, 'PENDING', { amount: true }],
  ['en attente', 'RESOLVED', {}, 'PENDING', { moot: true }],
  ['en attente sans écriture', 'RESOLVED', { debits: [] }, 'PENDING', { moot: true }],
  ['refusée', 'OPEN', null, 'REJECTED', { ask: true }],
  ['refusée', 'RESOLVED', null, 'REJECTED', {}],
  ['expirée', 'OPEN', null, 'EXPIRED', { ask: true }],
  ['expirée', 'RESOLVED', null, 'EXPIRED', {}],
  ['échouée', 'OPEN', null, 'FAILED', { ask: true, fail: true }],
  ['échouée', 'RESOLVED', null, 'FAILED', {}],
  ['exécutée', 'RESOLVED', DONE, 'EXECUTED', { amount: true }],
  [
    'exécutée sans écriture',
    'RESOLVED',
    { approved_by: OTHER, debits: [] },
    'EXECUTED',
    { amount: true, noEntry: true },
  ],
  ['aucune', 'RESOLVED', null, null, {}],
])('demande %s, anomalie %s', async (_name, status, over, request, seen) => {
  anomaly = row({
    status,
    resolvable: status === 'OPEN',
    ...(over ? { resolution: resolution(over) } : {}),
  });
  failed = request ? [{ approval_request_id: REQUEST, target_id: ID, status: request }] : [];
  show();
  await screen.findByText('Manque hors ligne');
  if (seen.fail) await screen.findByText(FAILED);
  if (seen.moot) await screen.findByText(MOOT);
  await act(async () => undefined);
  const present = (found: unknown, want: boolean | undefined) =>
    expect(Boolean(found)).toBe(Boolean(want));
  present(screen.queryByText(AMOUNT), seen.amount);
  present(screen.queryByText('À la charge de l’organisateur'), seen.amount && !seen.noEntry);
  present(screen.queryByText('Demandée par'), seen.amount);
  present(screen.queryByText(MOOT), seen.moot);
  present(screen.queryByText(/sans écriture/), seen.noEntry);
  present(screen.queryByText(FAILED), seen.fail);
  present(screen.queryByRole('button', { name: ASK }), seen.ask);
});

test('401, case « défaut du logiciel » changée : rien ne repart sans clic (OP-N401)', async () => {
  jest.spyOn(window, 'open').mockReturnValue(null);
  anomaly = row({ kind: 'NON_COMPLIANT_OPERATION' });
  providedBy = 'MERCHANT';
  post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
  post.mockResolvedValue({ approval_request_id: REQUEST });
  show();
  const dialog = await openDialog();
  const box = await within(dialog).findByRole('checkbox');
  await fill(dialog);
  await send(dialog);
  await within(dialog).findByRole('button', { name: 'Se réauthentifier' });
  await userEvent.click(box);
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });
  expect(post).toHaveBeenCalledTimes(1);
});

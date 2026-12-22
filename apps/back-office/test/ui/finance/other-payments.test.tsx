// Mission RS (ADR-351) : achats « Autre » sans ligne de relevé, photo du reçu à la demande, demande de perte à deux.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { checkLoss, amountText } from '@/features/finance/loss-input';
import { ReconciliationTab } from '@/features/finance/reconciliation-tab';
import type { FinanceEvent } from '@/features/finance/use-finance-event';
import { ApiFailure, bffGet, bffPost, navigation } from '@/lib/api/bff-client';
import { buildCsp, generateNonce } from '@/server/security/csp';
import { makeProfile, renderWithShell } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from './support';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const fetchMock = jest.fn();
const PAY_1 = 'a1111111-1111-4111-8111-111111111111';
const PAY_2 = 'a2222222-2222-4222-8222-222222222222';
const APPROVAL = 'b1111111-1111-4111-8111-111111111111';

const gap = (id: string, over: Record<string, unknown> = {}) => ({
  other_payment_id: id,
  ledger_id: LEDGER_ID,
  tx_id: 'c1111111-1111-4111-8111-111111111111',
  other_method: 'WAVE',
  amount: 25000,
  created_at: '2026-12-12T21:00:00Z',
  cash_session_id: null,
  ...over,
});

const handlers = (gaps: unknown) => ({
  getLedgerReconciliation: { data: [] },
  listStatementLines: page([]),
  listOtherPaymentGaps: gaps,
});

/** Réponse simulée du relais ; `type` : type MIME du corps. */
const reply = (status: number, type = 'application/problem+json') => ({
  ok: status === 200,
  status,
  blob: async () => new Blob([new Uint8Array([1, 2, 3])], { type }),
});

const storage = () =>
  JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage });

function show(opts: Parameters<typeof renderWithShell>[1] = {}) {
  return renderWithShell(<ReconciliationTab event={EVENT as unknown as FinanceEvent} />, {
    roles: ['ORGANIZER_ADMIN'],
    ...opts,
  });
}

const viewButton = () => screen.findByRole('button', { name: /^Voir la photo du reçu/ });

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe('liste des achats sans ligne de relevé', () => {
  it('deux pages : la suite part avec le curseur rendu', async () => {
    routeGet(get, {
      ...handlers(undefined),
      listOtherPaymentGaps: (p: Record<string, unknown> | undefined) =>
        p?.cursor === 'p2'
          ? page([gap(PAY_2, { other_method: 'CARD_TPE' })])
          : page([gap(PAY_1)], { has_more: true, next_cursor: 'p2' }),
    });
    show();
    expect(await screen.findByRole('cell', { name: 'Wave' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Charger|Voir plus|suite/i }));
    expect(await screen.findByRole('cell', { name: 'Carte sur TPE' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listOtherPaymentGaps',
      expect.objectContaining({ ledger_id: LEDGER_ID, cursor: 'p2' }),
    );
  });

  it('vide : état dit, sans bouton', async () => {
    routeGet(get, handlers(page([])));
    show();
    expect(await screen.findByText(/Aucun achat « Autre » en attente/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /photo/ })).toBeNull();
  });

  it('erreur de lecture : bandeau, pas de liste', async () => {
    routeGet(get, handlers(new ApiFailure({ status: 500, code: 'INTERNAL' })));
    show();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Achats « Autre » sans ligne de relevé')).toBeNull();
  });

  it.each(['CASHIER', 'SUPERVISOR'] as const)('%s : ni liste, ni photo, ni perte', async (role) => {
    routeGet(get, handlers(page([gap(PAY_1)])));
    show({ roles: [role] });
    await screen.findByText(/Rapprochement par compte/);
    expect(screen.queryByText(/sans ligne de relevé/)).toBeNull();
    expect(screen.queryByRole('button', { name: /photo|perte/ })).toBeNull();
    expect(get).not.toHaveBeenCalledWith('listOtherPaymentGaps', expect.anything());
  });

  it('OPERATOR_ADMIN : liste, photo et perte', async () => {
    routeGet(get, handlers(page([gap(PAY_1)])));
    show({ roles: ['OPERATOR_ADMIN'] });
    expect(await viewButton()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Demander une perte/ })).toBeInTheDocument();
  });
});

describe('photo du reçu', () => {
  beforeEach(() => routeGet(get, handlers(page([gap(PAY_1)]))));

  it('aucun chargement avant le clic, un seul après, sans cache ; rien ne reste après fermeture', async () => {
    fetchMock.mockResolvedValue(reply(200, 'image/png'));
    const { queryClient } = show();
    const button = await viewButton();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.querySelector('img')).toBeNull();

    fireEvent.click(button);
    fireEvent.click(button);
    const img = await screen.findByRole('img', { name: /Photo du reçu de l'achat : Wave/ });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`/api/bff/getOtherPaymentReceipt?other_payment_id=${PAY_1}`);
    expect(init).toMatchObject({
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      headers: { 'X-Requested-With': 'bo' },
    });
    const src = img.getAttribute('src')!;
    expect(src.startsWith('data:image/png;base64,')).toBe(true);
    expect(storage()).not.toContain('data:image');
    expect(window.location.href).not.toContain('data:');
    const cached = queryClient.getQueryCache().getAll();
    expect(JSON.stringify(cached.map((q) => [q.queryKey, q.state.data]))).not.toContain('image');

    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.innerHTML).not.toContain('data:image');
    // Rouvrir relit (nouvelle ligne d'audit) : rien n'a été gardé.
    fireEvent.click(button);
    await screen.findByRole('img');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fermée pendant le chargement : la requête est abandonnée et rien n’est affiché', async () => {
    let finish: (v: unknown) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise((r) => (finish = r)));
    show();
    fireEvent.click(await viewButton());
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(fetchMock.mock.calls[0]![1].signal.aborted).toBe(true);
    finish(reply(200, 'image/png'));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('la CSP admet la forme affichée (data:), sans élargissement à blob:', () => {
    const csp = buildCsp(generateNonce(), 'production');
    expect(csp).toContain("img-src 'self' data:;");
    expect(csp).not.toContain('blob:');
  });

  it.each([
    [410, /La photo a été effacée/],
    [404, /Aucune photo n'est jointe/],
    [403, /pas le droit de voir cette photo/],
    [503, /stockage des photos est momentanément indisponible/],
    [502, /stockage des photos est momentanément indisponible/],
    [500, /n'a pas pu être affichée/],
  ])('%s : message clair, aucune image', async (status, message) => {
    fetchMock.mockResolvedValue(reply(status));
    show();
    fireEvent.click(await viewButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('un succès qui n’est pas une image n’est pas affiché ; panne réseau dite', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, 'text/html')).mockRejectedValueOnce(new Error('x'));
    show();
    const button = await viewButton();
    for (let i = 0; i < 2; i++) {
      fireEvent.click(button);
      expect(await screen.findByRole('alert')).toHaveTextContent(/n'a pas pu être affichée/);
      expect(screen.queryByRole('img')).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    }
  });

  it('session expirée : renvoi vers la connexion', async () => {
    const assign = jest.spyOn(navigation, 'assign').mockImplementation(() => undefined);
    fetchMock.mockResolvedValue(reply(401));
    show();
    fireEvent.click(await viewButton());
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    assign.mockRestore();
  });
});

describe('demande de perte', () => {
  const purchase = { amount: 25000, currency: 'XOF' };

  it.each([
    ['0', 'motif', 'amount'],
    ['-5', 'motif', 'amount'],
    ['25001', 'motif', 'amountMax'],
  ])('montant %s refusé', (amount, _n, code) => {
    const r = checkLoss({ amount, reason: 'jamais reçu' }, purchase);
    expect(r.amount).toBe(code);
    expect(r.body).toBeUndefined();
  });

  it.each([
    ['', 'reason'],
    ['ab', 'reason'],
    ['a'.repeat(501), 'reason'],
    ['ligne un\nligne deux', 'reasonLine'],
    ['ligne un\u2028ligne deux', 'reasonLine'],
  ])('motif refusé (%#)', (reason, code) => {
    const r = checkLoss({ amount: '25000', reason }, purchase);
    expect(r.reason).toBe(code);
    expect(r.body).toBeUndefined();
  });

  it('montant prérempli en unités de la devise', () => {
    expect(amountText(25000, 'XOF')).toBe('25000');
    expect(amountText(4550, 'EUR')).toBe('45.50');
    expect(
      checkLoss({ amount: '45.50', reason: 'abc' }, { amount: 4550, currency: 'EUR' }),
    ).toEqual({ body: { amount: 4550, reason: 'abc' } });
  });

  async function openLoss() {
    routeGet(get, handlers(page([gap(PAY_1)])));
    show();
    await userEvent.click(await screen.findByRole('button', { name: /^Demander une perte/ }));
    return within(screen.getByRole('dialog'));
  }
  const send = () => userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande' }));

  it('saisie invalide : message, aucun appel', async () => {
    const dialog = await openLoss();
    const amount = dialog.getByLabelText('Montant de la perte (XOF)');
    expect(amount).toHaveValue('25000');
    fireEvent.change(amount, { target: { value: '30000' } });
    await send();
    expect(dialog.getByText(/ne peut pas dépasser/)).toBeInTheDocument();
    expect(dialog.getByText(/motif de 3 à 500/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('202 : « demande envoyée », corps sans acteur ni identifiant, lien vers la demande', async () => {
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    const dialog = await openLoss();
    await userEvent.type(dialog.getByLabelText('Motif (une seule ligne)'), '  Jamais reçu  ');
    await send();
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Demande envoyée.*Rien n'est écrit/,
    );
    expect(screen.queryByText(/perte enregistrée/i)).toBeNull();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    expect(post).toHaveBeenCalledTimes(1);
    const [op, params, body, opts] = post.mock.calls[0]!;
    expect(op).toBe('requestOtherPaymentLoss');
    expect(params).toEqual({ ledger_id: LEDGER_ID, other_payment_id: PAY_1 });
    expect(body).toEqual({ amount: 25000, reason: 'Jamais reçu' });
    expect(opts.idempotencyKey).toEqual(expect.any(String));
  });

  it('409 puis nouvel essai : message traduit, clé d’idempotence neuve', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const dialog = await openLoss();
    await userEvent.type(dialog.getByLabelText('Motif (une seule ligne)'), 'Jamais reçu');
    await send();
    expect(await dialog.findByText(/déjà rapproché, annulé ou passé en perte/)).toBeInTheDocument();
    await send();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it('authentification récente exigée : proposée, rien n’est annoncé envoyé', async () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    const dialog = await openLoss();
    await userEvent.type(dialog.getByLabelText('Motif (une seule ligne)'), 'Jamais reçu');
    await send();
    expect(await dialog.findByRole('button', { name: /authentifier/i })).toBeInTheDocument();
    expect(screen.queryByText(/Demande envoyée/)).toBeNull();
    open.mockRestore();
  });
});

describe('demande de perte : reprise après réauthentification', () => {
  it('un montant devenu invalide n’envoie rien', async () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    routeGet(get, handlers(page([gap(PAY_1)])));
    show();
    await userEvent.click(await screen.findByRole('button', { name: /^Demander une perte/ }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Motif (une seule ligne)'), 'Jamais reçu');
    await userEvent.click(dialog.getByRole('button', { name: 'Envoyer la demande' }));
    await dialog.findByRole('button', { name: /authentifier/i });
    fireEvent.change(dialog.getByLabelText('Montant de la perte (XOF)'), {
      target: { value: '30000' },
    });
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'bo-reauth-done' },
        }),
      );
    });
    expect(await dialog.findByText(/ne peut pas dépasser/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Demande envoyée/)).toBeNull();
    open.mockRestore();
  });
});

describe('approbation de la perte (deux personnes)', () => {
  const request = (requested_by: string) => ({
    approval_request_id: APPROVAL,
    action: 'OTHER_PAYMENT_LOSS',
    target_id: null,
    payload: { other_payment_id: PAY_1, amount: 25000, reason: 'Jamais reçu' },
    requested_by,
    requested_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    status: 'PENDING',
    decided_by: null,
    decided_at: null,
    decision_note: null,
    executed_tx_id: null,
    result: null,
    failure_code: null,
    failure_reason: null,
  });
  const open = (requested_by: string) => {
    get.mockResolvedValue(request(requested_by));
    renderWithShell(<ApprovalDetail approvalRequestId={APPROVAL} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
  };

  it('la personne qui a demandé ne peut pas approuver', async () => {
    open(makeProfile().user_id);
    await screen.findAllByText(/Perte d'un achat « Autre »/);
    expect(screen.queryByRole('button', { name: 'Approuver' })).toBeNull();
  });

  it('une autre personne le peut', async () => {
    open('99999999-9999-4999-8999-999999999999');
    expect(await screen.findByRole('button', { name: 'Approuver' })).toBeInTheDocument();
  });
});

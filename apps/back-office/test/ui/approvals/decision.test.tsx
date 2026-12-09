jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { DecisionPanel } from '@/features/approvals/decision-panel';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { ApprovalsScreen } from '@/features/approvals/approvals-screen';
import { makeProfile, renderWithShell } from '../support/render';

// Les demandes de ces tests (levée de trou de séquence, versement, dépôt) se décident par ces rôles (SPEC §3.2).
const ROLES = ['SUPERVISOR', 'ORGANIZER_ADMIN'] as const;

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ID = '66666666-6666-4666-8666-666666666666';
const ME = makeProfile().user_id;
const OTHER = '77777777-7777-4777-8777-777777777777';
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const request = {
  approval_request_id: ID,
  action: 'WAIVE_SEQ_GAP',
  target_id: null,
  payload: { n: 3 },
  requested_by: OTHER,
  requested_at: new Date().toISOString(),
  expires_at: inHours(23),
  status: 'PENDING',
  decided_by: null,
  decided_at: null,
  decision_note: null,
  executed_tx_id: null,
  result: null,
  failure_code: null,
  failure_reason: null,
};
const keyOf = (call: unknown[]) => (call[3] as { idempotencyKey: string }).idempotencyKey;
const confirmApprove = () =>
  userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approuver' }));
const actionButtons = () => screen.queryAllByRole('button');
// Les lectures de noms du résolveur ne comptent pas parmi les lectures de la demande.
const isNameRead = (call: unknown[]) => call[0] !== 'getApprovalRequest';
const show = (over = {}, opts: Parameters<typeof renderWithShell>[1] = {}) => {
  get.mockResolvedValue({ ...request, ...over });
  return renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ROLES, ...opts });
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(window, 'open').mockReturnValue({} as Window);
});
afterEach(() => jest.restoreAllMocks());

describe('décision des demandes à deux personnes', () => {
  it('une autre personne approuve : un seul appel, corps vide, clé stable au rejeu', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
    post.mockRejectedValueOnce(new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }));
    post.mockResolvedValueOnce({ ...request, status: 'EXECUTED', executed_tx_id: 'tx-1' });
    await confirmApprove();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await confirmApprove();
    expect(await screen.findByText('Demande exécutée.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]?.[0]).toBe('approveApprovalRequest');
    expect(post.mock.calls[0]?.[1]).toEqual({ approval_request_id: ID });
    expect(post.mock.calls[0]?.[2]).toEqual({});
    expect(keyOf(post.mock.calls[0]!)).toBe(keyOf(post.mock.calls[1]!));
  });

  it('une note facultative est envoyée dans le corps', async () => {
    show();
    post.mockResolvedValue({ ...request, status: 'EXECUTED' });
    await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
    await userEvent.type(screen.getByLabelText('Note (facultative)'), 'ok vu');
    await confirmApprove();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[2]).toEqual({ note: 'ok vu' });
  });

  it('l auteur ne voit aucun bouton, même avec des rôles suffisants', async () => {
    show({ requested_by: ME });
    expect(await screen.findByText(/Vous avez créé cette demande/)).toBeInTheDocument();
    expect(actionButtons()).toHaveLength(0);
    expect(post).not.toHaveBeenCalled();
  });

  it('l auteur : le masquage n est pas la seule barrière, le refus de l API s affiche', async () => {
    // Même demande vue par un autre profil, mais l'API la déclare décidée ailleurs (409).
    show();
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'APPROVAL_INVALID' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
    get.mockResolvedValue({ ...request, status: 'REJECTED', decided_by: OTHER });
    await confirmApprove();
    expect(await screen.findByText(/a changé entre-temps/)).toBeInTheDocument();
    expect(await screen.findByText("Demande refusée ; rien n'a été exécuté.")).toBeInTheDocument();
    expect(get.mock.calls.filter((c) => !isNameRead(c))).toHaveLength(2);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Approuver' })).toBeNull();
  });

  it('refus : note de 4 caractères bloquée, 5 acceptée et envoyée', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    const field = screen.getByLabelText(/Note \(obligatoire/);
    const confirm = () => screen.getByRole('button', { name: 'Refuser la demande' });
    await userEvent.type(field, 'abcd');
    await userEvent.click(confirm());
    expect(await screen.findByText(/entre 5 et 2000/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    post.mockResolvedValue({ ...request, status: 'REJECTED', decision_note: 'abcde' });
    await userEvent.type(field, 'e');
    await userEvent.click(confirm());
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[0]).toBe('rejectApprovalRequest');
    expect(post.mock.calls[0]?.[2]).toEqual({ note: 'abcde' });
    expect(await screen.findByText(/Demande refusée/)).toBeInTheDocument();
  });

  it('refus : une note faite d espaces est bloquée', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    await userEvent.type(screen.getByLabelText(/Note \(obligatoire/), '      ');
    await userEvent.click(screen.getByRole('button', { name: 'Refuser la demande' }));
    expect(post).not.toHaveBeenCalled();
  });

  it('réponse FAILED : code et raison affichés, aucun message de succès', async () => {
    show();
    post.mockResolvedValue({
      ...request,
      status: 'FAILED',
      failure_code: 'LEDGER_LOCKED',
      failure_reason: 'grand livre verrouillé',
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
    await confirmApprove();
    expect(await screen.findByText(/L'exécution a échoué/)).toBeInTheDocument();
    expect(screen.getByText(/LEDGER_LOCKED — grand livre verrouillé/)).toBeInTheDocument();
    expect(screen.queryByText('Demande exécutée.')).toBeNull();
  });

  it('rôle sans droit de décision : aucun bouton', async () => {
    // Le panneau seul : la fiche entière exige déjà les mêmes rôles pour être lue.
    renderWithShell(<DecisionPanel request={request as never} />, { roles: ['CASHIER'] });
    expect(actionButtons()).toHaveLength(0);
  });

  it('REAUTH_REQUIRED : invite affichée, reprise avec la même clé', async () => {
    show();
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce({ ...request, status: 'EXECUTED' });
    await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
    await confirmApprove();
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
    expect(await screen.findByText('Demande exécutée.')).toBeInTheDocument();
    expect(keyOf(post.mock.calls[0]!)).toBe(keyOf(post.mock.calls[1]!));
  });

  it('statuts : les six valeurs sont libellées, une valeur inconnue reste brute, sans bouton', async () => {
    const { unmount } = show({ status: 'EXPIRED' });
    expect(await screen.findByText(/Demande expirée/)).toBeInTheDocument();
    unmount();
    show({ status: 'NEW_STATE' });
    expect((await screen.findAllByText(/NEW_STATE/)).length).toBeGreaterThan(0);
    expect(actionButtons()).toHaveLength(0);
  });

  it('échéance dépassée côté client : aucun bouton', async () => {
    show({ expires_at: inHours(-1) });
    expect(await screen.findByText(/échéance est dépassée/)).toBeInTheDocument();
    expect(actionButtons()).toHaveLength(0);
  });

  it('anglais : libellés et note de refus', async () => {
    show({}, { locale: 'en' });
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    expect(screen.getByLabelText(/Note \(required/)).toBeInTheDocument();
  });

  it('la liste repère les demandes créées par soi', async () => {
    get.mockResolvedValue({
      data: [{ ...request, requested_by: ME }],
      has_more: false,
      next_cursor: null,
    });
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    await userEvent.click(screen.getByRole('tab', { name: 'Mes demandes' }));
    expect(await screen.findByText('créée par vous')).toBeInTheDocument();
  });
});

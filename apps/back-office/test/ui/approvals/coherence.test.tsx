// WP20 : une demande se décide par le rôle de son action (SPEC §3.2) ; les personnes et les objets visés sont nommés.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { ApprovalsScreen } from '@/features/approvals/approvals-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const ID = '66666666-6666-4666-8666-666666666666';
const AUTHOR = '77777777-7777-4777-8777-777777777777';
const EVENT = '88888888-8888-4888-8888-888888888888';
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const request = {
  approval_request_id: ID,
  action: 'WAIVE_SEQ_GAP',
  target_id: null,
  payload: {},
  requested_by: AUTHOR,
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
const serve = (over: Record<string, unknown> = {}) =>
  get.mockImplementation(async (op: string) => {
    if (op === 'getApprovalRequest') return { ...request, ...over };
    if (op === 'listUsers')
      return {
        data: [{ user_id: AUTHOR, display_name: 'Awa Diop' }],
        has_more: false,
        next_cursor: null,
      };
    if (op === 'getEvent')
      return { event_id: EVENT, operator_id: DEMO_OPERATOR_ID, name: 'Festival Sahel' };
    throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
  });

beforeEach(() => jest.clearAllMocks());

describe('décision selon le rôle de l’action', () => {
  it('SUPERVISOR : les boutons sont offerts pour une levée de trou de séquence', async () => {
    serve();
    renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByRole('button', { name: 'Approuver' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refuser' })).toBeInTheDocument();
  });

  it('ORGANIZER_ADMIN : pas de boutons, la raison dit qui doit décider', async () => {
    serve();
    renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/doit être validée par : Superviseur/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Approuver' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Refuser' })).toBeNull();
  });

  it('versement : un SUPERVISOR ne décide pas, un OPERATOR_ADMIN oui', async () => {
    serve({ action: 'PAYOUT' });
    const r = renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/doit être validée par/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Approuver' })).toBeNull();
    r.unmount();
    renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByRole('button', { name: 'Approuver' })).toBeInTheDocument();
  });

  it('liste « À valider » : une demande d’un autre rôle n’y figure pas', async () => {
    get.mockResolvedValue({
      data: [request, { ...request, approval_request_id: 'b', action: 'FORCE_CENTRAL_AUTHORITY' }],
      has_more: false,
      next_cursor: null,
    });
    renderWithShell(<ApprovalsScreen />, { roles: ['SUPERVISOR'] });
    await screen.findAllByText('À valider', { selector: 'span' });
    expect(screen.getAllByText('À valider', { selector: 'span' })).toHaveLength(1);
  });
});

describe('noms à la place des identifiants', () => {
  it('auteur par son nom dans le talon, objet visé par le nom de l’événement', async () => {
    serve({ action: 'EVENT_GO_LIVE', target_id: EVENT, payload: { event_id: EVENT } });
    renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ['ORGANIZER_ADMIN'] });
    const stub = await screen.findByRole('group', { name: 'Signatures de la demande' });
    expect((await within(stub).findAllByText(/Awa Diop/)).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(/Festival Sahel/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(EVENT)).toBeNull();
  });
});

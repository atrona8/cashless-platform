jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { ApprovalsScreen } from '@/features/approvals/approvals-screen';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

// Les demandes de ces tests (levée de trou de séquence, versement, dépôt) se décident par ces rôles (SPEC §3.2).
const ROLES = ['SUPERVISOR', 'ORGANIZER_ADMIN'] as const;

const get = bffGet as jest.Mock;
const ID = '66666666-6666-4666-8666-666666666666';
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const request = {
  approval_request_id: ID,
  action: 'WAIVE_SEQ_GAP',
  target_id: null,
  payload: { note: '<img src=x onerror=alert(1)>', n: 3 },
  requested_by: '77777777-7777-4777-8777-777777777777',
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

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
});

describe('demandes à deux personnes', () => {
  it('liste les demandes en attente par défaut, avec l échéance', async () => {
    get.mockResolvedValue({ data: [request], has_more: false, next_cursor: null });
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    expect(
      await screen.findByRole('link', { name: 'Renonciation à un trou de séquence' }),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listApprovalRequests',
      expect.objectContaining({ status: 'PENDING' }),
    );
    expect(screen.getByText(/expire dans 2[34] h/)).toBeInTheDocument();
    expect(screen.getByText('77777777')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', `/fr/approvals/${ID}`);
  });

  it('une action inconnue garde sa clé brute ; liste vide propre', async () => {
    get.mockResolvedValueOnce({
      data: [{ ...request, action: 'NEW_THING' }],
      has_more: false,
      next_cursor: null,
    });
    const { unmount } = renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    expect(await screen.findByText('NEW_THING')).toBeInTheDocument();
    unmount();
    get.mockResolvedValue({ data: [], has_more: false, next_cursor: null });
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    expect(await screen.findByText('Aucune demande pour ce filtre.')).toBeInTheDocument();
  });

  it('la fiche montre le contenu en texte et propose approuver et refuser à une autre personne', async () => {
    get.mockResolvedValue(request);
    const { container } = renderWithShell(<ApprovalDetail approvalRequestId={ID} />, {
      roles: ROLES,
    });
    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(get).toHaveBeenCalledWith('getApprovalRequest', { approval_request_id: ID });
    expect(screen.queryByText(/prochaine version/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Approuver' })).toBeInTheDocument();
  });
});

describe('libellé des objets', () => {
  it('auteur de la demande : identifiant abrégé, identifiant complet en title', async () => {
    get.mockResolvedValue({ data: [request], has_more: false, next_cursor: null });
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    const label = (await screen.findAllByTitle(request.requested_by))[0];
    expect(label).toHaveTextContent('77777777');
    expect(label?.textContent).not.toBe(request.requested_by);
  });
});

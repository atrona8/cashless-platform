jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { ApprovalsScreen } from '@/features/approvals/approvals-screen';
import { canDecide } from '@/features/approvals/can-decide';
import { TwoSignatureStub } from '@/components/ui/two-signature-stub';
import { makeProfile, renderWithShell } from '../support/render';

// Les demandes de ces tests (levée de trou de séquence, versement, dépôt) se décident par ces rôles (SPEC §3.2).
const ROLES = ['SUPERVISOR', 'ORGANIZER_ADMIN'] as const;

const get = bffGet as jest.Mock;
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
  requested_at: '2026-12-01T10:00:00Z',
  expires_at: inHours(23),
  status: 'PENDING' as const,
  decided_by: null,
  decided_at: null,
  decision_note: null,
  executed_tx_id: null,
  result: null,
  failure_code: null,
  failure_reason: null,
};
const show = (over = {}) => {
  get.mockResolvedValue({ ...request, ...over });
  return renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ROLES });
};
const stub = async () => screen.findByRole('group', { name: 'Signatures de la demande' });

beforeEach(() => jest.clearAllMocks());

describe('talon à deux signatures sur la fiche', () => {
  it('en attente : l auteur à gauche, la seconde personne attendue en or', async () => {
    const { container } = show();
    const g = await stub();
    expect(within(g).getByRole('heading', { name: 'Demande' })).toBeInTheDocument();
    expect(within(g).getByRole('heading', { name: 'Seconde personne' })).toBeInTheDocument();
    expect(within(g).getByText('77777777')).toBeInTheDocument();
    expect(within(g).getByText(/En attente d'une seconde personne, jusqu'au/)).toHaveClass(
      'text-goldink',
    );
    expect(g.querySelector('.stub-you')).toBeNull();
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('approuvée par une autre personne : état approuvé et nom court, pas de nom inventé', async () => {
    show({ status: 'EXECUTED', decided_by: OTHER, decided_at: '2026-12-02T10:00:00Z' });
    const g = await stub();
    expect(within(g).getByText('Exécutée')).toHaveClass('text-green');
    expect(within(g).getAllByText('77777777')).toHaveLength(2);
  });

  it('refusée avec note : la note sous la seconde moitié', async () => {
    show({
      status: 'REJECTED',
      decided_by: OTHER,
      decided_at: '2026-12-02T10:00:00Z',
      decision_note: 'Montant non justifié',
    });
    const g = await stub();
    expect(within(g).getByText('Rejetée')).toHaveClass('text-red');
    expect(within(g).getByText('Montant non justifié')).toHaveClass('text-ink2');
  });

  it('échue : jamais affichée en attente, même si le statut est encore PENDING', async () => {
    show({ expires_at: inHours(-2) });
    const g = await stub();
    expect(within(g).getByText('Expirée')).toBeInTheDocument();
    expect(within(g).queryByText(/En attente/)).toBeNull();
  });

  it('état inconnu : la valeur brute, sans état inventé', async () => {
    show({ status: 'SUSPENDED' });
    const g = await stub();
    expect(within(g).getByText('SUSPENDED')).toBeInTheDocument();
  });

  it('échouée : état propre, en libellé de l API', async () => {
    show({ status: 'FAILED', decided_by: OTHER, decided_at: '2026-12-02T10:00:00Z' });
    expect((await stub()).textContent).toContain('Échouée');
  });

  it('« Vous » des deux côtés quand la même personne figure aux deux', async () => {
    show({
      requested_by: ME,
      status: 'REJECTED',
      decided_by: ME,
      decided_at: request.requested_at,
    });
    const g = await stub();
    expect(within(g).getAllByText('Vous')).toHaveLength(2);
    expect(g.querySelectorAll('.stub-you')).toHaveLength(2);
  });

  it('en anglais, les titres et l état attendu sont traduits', async () => {
    get.mockResolvedValue(request);
    renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { locale: 'en', roles: ROLES });
    const g = await screen.findByRole('group', { name: 'Request signatures' });
    expect(within(g).getByRole('heading', { name: 'Second person' })).toBeInTheDocument();
  });
});

describe('TwoSignatureStub isolé', () => {
  it('rend les deux moitiés sans attribut style', () => {
    const { container } = renderWithShell(
      <TwoSignatureStub
        label="Signatures"
        requester={{ title: 'A', who: 'x', isYou: true }}
        second={{ title: 'B', who: 'y', state: 'other', stateLabel: 'Autre', note: 'n' }}
      />,
    );
    expect(container.querySelectorAll('section')).toHaveLength(2);
    expect(container.querySelector('[style]')).toBeNull();
  });
});

describe('« À valider » dans la liste', () => {
  const list = (items: unknown[]) => {
    get.mockResolvedValue({ data: items, has_more: false, next_cursor: null });
    return renderWithShell(<ApprovalsScreen />, { roles: ROLES });
  };

  it('affiché pour une autre personne avec le droit, pas pour l auteur', async () => {
    list([request, { ...request, approval_request_id: 'b', requested_by: ME }]);
    expect(await screen.findAllByText('À valider', { selector: 'span' })).toHaveLength(1);
  });

  it('absent pour une demande échue ou déjà décidée', async () => {
    list([
      { ...request, expires_at: inHours(-1) },
      { ...request, approval_request_id: 'c', status: 'REJECTED' },
    ]);
    // L'onglet « Décidées » montre la demande rejetée ; l'échue n'y est pas (encore en attente).
    await userEvent.click(screen.getByRole('tab', { name: 'Décidées' }));
    expect(await screen.findByText('Rejetée', { selector: 'span' })).toBeInTheDocument();
    expect(screen.queryByText('À valider', { selector: 'span' })).toBeNull();
  });

  it('canDecide reprend les conditions du panneau', () => {
    const can = (op: string) => op === 'approveApprovalRequest';
    const now = Date.now();
    expect(canDecide(request, ME, can, now)).toBe(true);
    expect(canDecide({ ...request, requested_by: ME }, ME, can, now)).toBe(false);
    expect(canDecide(request, ME, () => false, now)).toBe(false);
    expect(canDecide({ ...request, status: 'APPROVED' as const }, ME, can, now)).toBe(false);
    expect(canDecide(request, ME, can, now + 48 * 3_600_000)).toBe(false);
  });
});

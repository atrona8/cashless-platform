// WP20 : retrait et attribution de rôle selon les règles de l'API (jamais à soi-même ; même droit qu'attribuer).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { canManageAssignment } from '@/features/staff/role-scope';
import { OperatorAdminsScreen } from '@/features/operator-admins/operator-admins-screen';
import { DEMO_OPERATOR_ID as OP, makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const ME = makeProfile().user_id;
const OTHER = '88888888-8888-4888-8888-888888888888';
const ORG = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const assignment = (id: string, role: string, scope_type: string, extra = {}) => ({
  assignment_id: id,
  role,
  scope_type,
  scope_id: scope_type === 'OPERATOR' ? OP : ORG,
  granted_by: null,
  granted_at: '2026-12-02T08:00:00Z',
  revoked_at: null,
  ...extra,
});
const user = (user_id: string, display_name: string, role_assignments: unknown[]) => ({
  user_id,
  operator_id: OP,
  issuer: 'https://id.test',
  subject: `sub-${user_id}`,
  display_name,
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  role_assignments,
});
const serve = (users: unknown[]) =>
  get.mockImplementation(async (op: string) => (op === 'listUsers' ? page(users) : page([])));

beforeEach(() => jest.clearAllMocks());

describe('personnel : retrait et attribution', () => {
  it('jamais sur sa propre ligne : ni « Retirer » ni « Attribuer »', async () => {
    serve([
      user(ME, 'Moi-même', [assignment('a1', 'SUPERVISOR', 'ORGANIZER')]),
      user(OTHER, 'Awa Ndiaye', [assignment('a2', 'SUPERVISOR', 'ORGANIZER')]),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /Retirer : .* — Moi-même/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Attribuer un rôle : Moi-même/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Retirer : .* — Awa Ndiaye/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Attribuer un rôle : Awa Ndiaye/ }),
    ).toBeInTheDocument();
  });

  it('ORGANIZER_ADMIN : retire un superviseur ou un caissier, pas un administrateur', async () => {
    serve([
      user(OTHER, 'Awa Ndiaye', [
        assignment('a1', 'SUPERVISOR', 'ORGANIZER'),
        assignment('a2', 'ORGANIZER_ADMIN', 'ORGANIZER'),
        assignment('a3', 'OPERATOR_ADMIN', 'OPERATOR'),
      ]),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(await screen.findAllByRole('button', { name: /^Retirer : / })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Retirer : Superviseur/ })).toBeInTheDocument();
  });

  it('une attribution déjà retirée n’offre aucune action', async () => {
    serve([
      user(OTHER, 'Awa Ndiaye', [
        assignment('a1', 'SUPERVISOR', 'ORGANIZER', { revoked_at: '2026-12-03T08:00:00Z' }),
      ]),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /^Retirer : / })).toBeNull();
    expect(screen.getByText('Aucun rôle')).toBeInTheDocument();
  });

  it('canManageAssignment : mêmes règles que l’attribution (API `canGrant`)', () => {
    const op = new Set(['OPERATOR_ADMIN']);
    const org = new Set(['ORGANIZER_ADMIN']);
    const plat = new Set(['PLATFORM_ADMIN']);
    expect(canManageAssignment(op, 'ORGANIZER_ADMIN', 'ORGANIZER')).toBe(true);
    expect(canManageAssignment(op, 'PERSONALIZER', 'OPERATOR')).toBe(true);
    expect(canManageAssignment(op, 'PLATFORM_ADMIN', 'PLATFORM')).toBe(false);
    expect(canManageAssignment(org, 'CASHIER', 'EVENT')).toBe(true);
    expect(canManageAssignment(org, 'ORGANIZER_ADMIN', 'ORGANIZER')).toBe(false);
    expect(canManageAssignment(org, 'PERSONALIZER', 'OPERATOR')).toBe(false);
    expect(canManageAssignment(plat, 'OPERATOR_ADMIN', 'OPERATOR')).toBe(true);
    expect(canManageAssignment(plat, 'SUPERVISOR', 'EVENT')).toBe(false);
  });
});

describe('administrateurs du prestataire', () => {
  it('pas de « Retirer » sur sa propre ligne', async () => {
    serve([
      user(ME, 'Moi-même', [assignment('a1', 'OPERATOR_ADMIN', 'OPERATOR')]),
      user(OTHER, 'Awa Ndiaye', [assignment('a2', 'OPERATOR_ADMIN', 'OPERATOR')]),
    ]);
    renderWithShell(<OperatorAdminsScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /à Moi-même/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Retirer le rôle .* à Awa Ndiaye/ })).toHaveLength(
      1,
    );
  });

  it('ORGANIZER_ADMIN : ni attribution ni retrait des rôles de niveau prestataire', async () => {
    serve([user(OTHER, 'Awa Ndiaye', [assignment('a2', 'OPERATOR_ADMIN', 'OPERATOR')])]);
    renderWithShell(<OperatorAdminsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /à Awa Ndiaye/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Attribuer/ })).toBeNull();
  });
});

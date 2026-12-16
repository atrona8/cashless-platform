// WP17, T084 : à la fermeture du dialogue « Retirer le rôle » (Échap, Annuler), le focus revient au bouton qui l'a ouvert.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { OperatorAdminsScreen } from '@/features/operator-admins/operator-admins-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const U1 = '11111111-aaaa-4111-8111-aaaaaaaaaaaa';
const users = [
  {
    user_id: U1,
    operator_id: OP,
    issuer: 'i',
    subject: U1,
    display_name: 'Awa Admin',
    status: 'ACTIVE',
    created_at: '2026-12-01T08:00:00Z',
    disabled_at: null,
    role_assignments: [
      {
        assignment_id: 'a1',
        role: 'OPERATOR_ADMIN',
        scope_type: 'OPERATOR',
        scope_id: OP,
        granted_by: null,
        granted_at: '2026-12-02T08:00:00Z',
        revoked_at: null,
        managed: true,
      },
    ],
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue({ data: users, has_more: false, next_cursor: null });
});

describe('OPE-13 : le focus revient au bouton Retirer', () => {
  it.each([
    ['Échap', async (u: ReturnType<typeof userEvent.setup>) => u.keyboard('{Escape}')],
    [
      'Annuler',
      async (u: ReturnType<typeof userEvent.setup>) =>
        u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' })),
    ],
  ])('fermeture par %s', async (_name, close) => {
    const user = userEvent.setup();
    renderWithShell(<OperatorAdminsScreen />, { roles: ['OPERATOR_ADMIN'] });
    const opener = await screen.findByRole('button', {
      name: /Retirer le rôle Administrateur prestataire à Awa Admin/,
    });
    opener.focus();
    await user.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(opener).not.toHaveFocus();
    await close(user);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });
});

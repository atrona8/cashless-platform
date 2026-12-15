jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

// Interrupteur de test : retire les droits d'écriture (`grantRole`, `revokeRole`) à un profil qui peut lire.
let denyWrites = false;
jest.mock('@/lib/roles', () => {
  const actual = jest.requireActual('@/lib/roles');
  return {
    ...actual,
    canCall: (roles: ReadonlySet<string>, op: string) =>
      denyWrites && (op === 'grantRole' || op === 'revokeRole') ? false : actual.canCall(roles, op),
  };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OperatorAdminsScreen } from '@/features/operator-admins/operator-admins-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ADMIN = { roles: ['OPERATOR_ADMIN'] } as const;
const U1 = '11111111-aaaa-4111-8111-aaaaaaaaaaaa';
const U2 = '22222222-bbbb-4222-8222-bbbbbbbbbbbb';
const U3 = '33333333-cccc-4333-8333-cccccccccccc';
const U4 = '44444444-dddd-4444-8444-dddddddddddd';
const assignment = (
  id: string,
  role: string,
  scope = 'OPERATOR',
  revoked: string | null = null,
) => ({
  assignment_id: id,
  role,
  scope_type: scope,
  scope_id: OP,
  granted_by: null,
  granted_at: '2026-12-02T08:00:00Z',
  revoked_at: revoked,
  managed: true,
});
const person = (id: string, name: string, assignments: unknown[], status = 'ACTIVE') => ({
  user_id: id,
  operator_id: OP,
  issuer: 'i',
  subject: id,
  display_name: name,
  status,
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  role_assignments: assignments,
});
const USERS = [
  person(U1, 'Awa Admin', [assignment('a1', 'OPERATOR_ADMIN')]),
  person(U2, 'Boubacar Perso', [assignment('a2', 'PERSONALIZER')]),
  person(U3, 'Caissier Cheikh', [assignment('a3', 'CASHIER', 'EVENT')]),
  person(U4, 'Ancien Admin', [
    assignment('a4', 'OPERATOR_ADMIN', 'OPERATOR', '2026-12-05T08:00:00Z'),
  ]),
];

async function choose(user: ReturnType<typeof userEvent.setup>, label: RegExp, option: RegExp) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  jest.clearAllMocks();
  denyWrites = false;
  get.mockResolvedValue({ data: USERS, has_more: false, next_cursor: null });
});

describe('administrateurs du prestataire (OPE-13)', () => {
  it('liste les seuls rôles OPERATOR_ADMIN et PERSONALIZER actifs de portée prestataire', async () => {
    const { container } = renderWithShell(<OperatorAdminsScreen />, ADMIN);
    expect(await screen.findByText('Awa Admin')).toBeInTheDocument();
    expect(screen.getByText('Boubacar Perso')).toBeInTheDocument();
    expect(screen.queryByText('Caissier Cheikh')).toBeNull();
    expect(screen.queryByText('Ancien Admin')).toBeNull();
    expect(get).toHaveBeenCalledWith('listUsers', expect.objectContaining({ operator_id: OP }));
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('un personnalisateur se retire comme un administrateur (bouton présent pour l’OPERATOR_ADMIN)', async () => {
    renderWithShell(<OperatorAdminsScreen />, ADMIN);
    expect(
      await screen.findByRole('button', {
        name: /Retirer le rôle Personnalisateur à Boubacar Perso/,
      }),
    ).toBeInTheDocument();
  });

  it('filtre par rôle', async () => {
    const user = userEvent.setup();
    renderWithShell(<OperatorAdminsScreen />, ADMIN);
    await screen.findByText('Awa Admin');
    await choose(user, /^Rôle/, /^Personnalisateur$/);
    expect(screen.queryByText('Awa Admin')).toBeNull();
    expect(screen.getByText('Boubacar Perso')).toBeInTheDocument();
  });

  it('attribue PERSONALIZER à la portée du prestataire, sans autre rôle ni portée proposés', async () => {
    post.mockResolvedValue(assignment('new', 'PERSONALIZER'));
    const user = userEvent.setup();
    renderWithShell(<OperatorAdminsScreen />, ADMIN);
    await screen.findByText('Awa Admin');
    await user.click(screen.getByRole('button', { name: 'Attribuer un rôle' }));
    const panel = screen.getByRole('dialog');
    await user.click(within(panel).getByRole('combobox', { name: /^Rôle/ }));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Administrateur prestataire',
      'Personnalisateur',
    ]);
    await user.click(screen.getByRole('option', { name: 'Personnalisateur' }));
    await user.click(within(panel).getByRole('combobox', { name: /^Personne/ }));
    expect(screen.queryByRole('option', { name: /Caissier/ })).not.toBeNull();
    await user.click(screen.getByRole('option', { name: /Caissier Cheikh/ }));
    await user.click(within(panel).getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'grantRole',
      { operator_id: OP, user_id: U3 },
      { role: 'PERSONALIZER', scope_type: 'OPERATOR', scope_id: OP },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Rôle attribué.')).toBeInTheDocument();
  });

  it.each([
    [403, 'FORBIDDEN', /pas le droit/],
    [409, 'CONFLICT_STATE', /déjà changé d'état/],
  ])('affiche le refus %i de l’API', async (status, code, text) => {
    post.mockRejectedValue(new ApiFailure({ status, code }));
    const user = userEvent.setup();
    renderWithShell(<OperatorAdminsScreen />, ADMIN);
    await screen.findByText('Awa Admin');
    await user.click(screen.getByRole('button', { name: 'Attribuer un rôle' }));
    const panel = screen.getByRole('dialog');
    await choose(user, /^Personne/, /Awa Admin/);
    await user.click(within(panel).getByRole('button', { name: 'Attribuer' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent(text);
    expect(screen.queryByText('Rôle attribué.')).toBeNull();
  });

  it('retire un rôle après confirmation', async () => {
    post.mockResolvedValue({});
    const user = userEvent.setup();
    renderWithShell(<OperatorAdminsScreen />, ADMIN);
    await screen.findByText('Awa Admin');
    await user.click(
      screen.getByRole('button', {
        name: /Retirer le rôle Administrateur prestataire à Awa Admin/,
      }),
    );
    expect(post).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Retirer le rôle' }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'revokeRole',
      { operator_id: OP, assignment_id: 'a1' },
      undefined,
      {
        idempotencyKey: expect.any(String),
      },
    );
  });

  it('un administrateur de la plateforme voit aussi le bouton d’attribution (droit du contrat)', async () => {
    renderWithShell(<OperatorAdminsScreen />, { roles: ['PLATFORM_ADMIN'] });
    await screen.findByText('Awa Admin');
    expect(screen.getByRole('button', { name: 'Attribuer un rôle' })).toBeInTheDocument();
  });

  it('sans le droit grantRole ni revokeRole, aucun bouton d’écriture, la lecture reste', async () => {
    denyWrites = true;
    renderWithShell(<OperatorAdminsScreen />, ADMIN);
    expect(await screen.findByText('Awa Admin')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Attribuer un rôle' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Retirer le rôle/ })).toBeNull();
  });
});

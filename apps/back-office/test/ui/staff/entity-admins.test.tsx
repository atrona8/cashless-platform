// Audit AU-3 : administrateurs sur la fiche d'une entité (UX-001 à UX-003) et désactivation d'un compte (UX-045).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { EntityAdmins } from '@/features/staff/entity-admins';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ORG = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const USER = '88888888-8888-4888-8888-888888888888';

const admin = (role: string, scopeType: string, scopeId: string) => ({
  user_id: USER,
  display_name: 'Awa Ndiaye',
  status: 'ACTIVE',
  // « Qui gère qui » vient de l'API (mission E) : l'écran reflète `managed` et `can_disable`.
  managed: true,
  can_disable: true,
  role_assignments: [
    {
      assignment_id: 'a-1',
      role,
      scope_type: scopeType,
      scope_id: scopeId,
      revoked_at: null,
      managed: true,
    },
  ],
});

const render = (roles: readonly string[]) =>
  renderWithShell(<EntityAdmins operatorId={OP} role="ORGANIZER_ADMIN" scopeId={ORG} />, {
    roles,
  } as never);

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue({
    data: [admin('ORGANIZER_ADMIN', 'ORGANIZER', ORG)],
    has_more: false,
    next_cursor: null,
  });
});

describe('administrateurs d’un organisateur', () => {
  it('un seul administrateur actif : alerte', async () => {
    render(['OPERATOR_ADMIN']);
    expect(await screen.findByText('Awa Ndiaye')).toBeInTheDocument();
    expect(screen.getByText(/au moins deux administrateurs actifs/)).toBeInTheDocument();
  });

  it('inviter par e-mail : lien envoyé, aucun mot de passe, puis rôle fixé sans rien à choisir', async () => {
    post
      .mockResolvedValueOnce({
        user: { user_id: 'u-2', display_name: 'Binta' },
        login: 'binta@exemple.test',
      })
      .mockResolvedValueOnce({ assignment_id: 'a-2' });
    const user = userEvent.setup();
    render(['OPERATOR_ADMIN']);
    await user.click(await screen.findByRole('button', { name: 'Inviter un administrateur' }));
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Binta');
    await user.type(screen.getByLabelText('E-mail'), 'binta@exemple.test');
    await user.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(await screen.findByText(/Rôle donné : Administrateur organisateur/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0]![0]).toBe('createStaffInvitation');
    expect(post.mock.calls[1]![0]).toBe('grantRole');
    expect(post.mock.calls[1]![2]).toEqual({
      role: 'ORGANIZER_ADMIN',
      scope_type: 'ORGANIZER',
      scope_id: ORG,
    });
  });

  it('e-mail impossible (503) : secours par mot de passe provisoire, sous une autre clé', async () => {
    const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }))
      .mockResolvedValueOnce({
        user: { user_id: 'u-2', display_name: 'Binta' },
        login: 'binta@exemple.test',
        temporary_password: 'Provisoire-1234',
      });
    const user = userEvent.setup();
    render(['OPERATOR_ADMIN']);
    await user.click(await screen.findByRole('button', { name: 'Inviter un administrateur' }));
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Binta');
    await user.type(screen.getByLabelText('E-mail'), 'binta@exemple.test');
    await user.click(screen.getByRole('button', { name: 'Créer le compte' }));
    await user.click(
      await screen.findByRole('button', { name: 'Créer avec un mot de passe provisoire' }),
    );
    expect(await screen.findByTestId('staff-temporary-password')).toHaveTextContent('Provisoire');
    expect(post.mock.calls[1]![0]).toBe('createStaffAccount');
    expect(post.mock.calls[1]![3]).not.toEqual(post.mock.calls[0]![3]);
  });

  it('renvoyer l’invitation : confirmation puis appel', async () => {
    get.mockResolvedValue({
      data: [{ ...admin('ORGANIZER_ADMIN', 'ORGANIZER', ORG), email: 'awa@exemple.test' }],
      has_more: false,
      next_cursor: null,
    });
    post.mockResolvedValue({});
    const user = userEvent.setup();
    render(['OPERATOR_ADMIN']);
    await user.click(await screen.findByRole('button', { name: /Renvoyer l'invitation : Awa/ }));
    await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }));
    expect(await screen.findByText('Invitation envoyée à Awa Ndiaye.')).toBeInTheDocument();
    expect(post.mock.calls[0]!.slice(0, 2)).toEqual([
      'sendUserInvitation',
      { operator_id: OP, user_id: USER },
    ]);
  });

  it('désactiver : confirmation puis appel (disableUser de la mission E)', async () => {
    post.mockResolvedValue({});
    const user = userEvent.setup();
    render(['OPERATOR_ADMIN']);
    await user.click(await screen.findByRole('button', { name: /Désactiver : Awa/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/ne pourra plus se connecter/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Désactiver le compte' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]!.slice(0, 2)).toEqual([
      'disableUser',
      { operator_id: OP, user_id: USER },
    ]);
  });

  it('réactiver : proposé pour un compte désactivé, avec le même droit, puis appel enableUser', async () => {
    get.mockResolvedValue({
      data: [{ ...admin('ORGANIZER_ADMIN', 'ORGANIZER', ORG), status: 'DISABLED' }],
      has_more: false,
      next_cursor: null,
    });
    post.mockResolvedValue({});
    const user = userEvent.setup();
    render(['OPERATOR_ADMIN']);
    expect(await screen.findByRole('button', { name: /Réactiver : Awa/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Désactiver : Awa/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Réactiver : Awa/ }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Réactiver le compte' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]!.slice(0, 2)).toEqual([
      'enableUser',
      { operator_id: OP, user_id: USER },
    ]);
  });

  it('sans can_disable (l’API ne gère pas tous les rôles de la personne) : ni désactiver, ni réactiver, ni renvoyer', async () => {
    get.mockResolvedValue({
      data: [
        { ...admin('ORGANIZER_ADMIN', 'ORGANIZER', ORG), can_disable: false, email: 'a@b.test' },
      ],
      has_more: false,
      next_cursor: null,
    });
    render(['OPERATOR_ADMIN']);
    expect(await screen.findByText('Awa Ndiaye')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Désactiver|Réactiver|Renvoyer/ })).toBeNull();
  });

  it('un organisateur ne peut ni inviter, ni retirer, ni désactiver un autre administrateur (l’API ne le gère pas)', async () => {
    get.mockResolvedValue({
      data: [
        {
          ...admin('ORGANIZER_ADMIN', 'ORGANIZER', ORG),
          managed: false,
          can_disable: false,
          role_assignments: [
            {
              assignment_id: 'a-1',
              role: 'ORGANIZER_ADMIN',
              scope_type: 'ORGANIZER',
              scope_id: ORG,
              revoked_at: null,
              managed: false,
            },
          ],
        },
      ],
      has_more: false,
      next_cursor: null,
    });
    render(['ORGANIZER_ADMIN']);
    expect(await screen.findByText('Awa Ndiaye')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Désactiver|Réactiver|Retirer|Inviter/ }),
    ).toBeNull();
  });
});

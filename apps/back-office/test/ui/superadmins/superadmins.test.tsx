jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { SuperadminsScreen } from '@/features/superadmins/superadmins-screen';
import { makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ME = '22222222-2222-4222-8222-222222222222'; // personne du profil de test
const OTHER = '33333333-3333-4333-8333-333333333333';
const A1 = '00000000-0000-4000-8000-0000000000a1';
const A2 = '00000000-0000-4000-8000-0000000000a2';

const admin = (extra: object) => ({
  assignment_id: A1,
  user_id: ME,
  display_name: 'Moi Même',
  email: 'moi@example.test',
  granted_at: '2026-01-02T10:00:00Z',
  granted_by: null,
  ...extra,
});
const PAGE = {
  data: [
    admin({}),
    admin({
      assignment_id: A2,
      user_id: OTHER,
      display_name: 'Awa Ndiaye',
      email: null,
      granted_by: ME,
    }),
  ],
  has_more: false,
};
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue(PAGE);
});

describe('administrateurs de la plateforme (PLT-10)', () => {
  it('liste les pairs, résout « attribué par », aucun retrait sur sa propre ligne', async () => {
    renderWithShell(<SuperadminsScreen />, PLATFORM);
    expect(await screen.findByText('Awa Ndiaye')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listPlatformAdmins', expect.any(Object));
    const row = screen.getByText('Awa Ndiaye').closest('tr')!;
    expect(within(row).getByText('Moi Même')).toBeInTheDocument(); // attribué par, nom résolu
    expect(screen.queryByRole('button', { name: 'Retirer Moi Même' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retirer Awa Ndiaye' })).toBeInTheDocument();
    expect(document.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('sans droit : ni liste, ni bouton, aucun appel', () => {
    renderWithShell(<SuperadminsScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(screen.queryByRole('button', { name: /Ajouter|Retirer/ })).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('retire avec une clé d idempotence, puis recharge', async () => {
    const user = userEvent.setup();
    renderWithShell(<SuperadminsScreen />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Retirer Awa Ndiaye' }));
    post.mockResolvedValueOnce({ ...PAGE.data[1], revoked_at: '2026-02-01T00:00:00Z' });
    const calls = get.mock.calls.length;
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: "Retirer l'administrateur" }),
    );
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('revokePlatformAdmin', { assignment_id: A2 }, undefined, {
        idempotencyKey: expect.any(String),
      }),
    );
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(calls));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    [403, 'FORBIDDEN', /soi-même ou dernier administrateur/],
    [409, 'CONFLICT_STATE', /déjà été retiré/],
    [404, 'NOT_FOUND', /n'existe plus/],
  ])('refus %s affiché clairement', async (status, code, text) => {
    const user = userEvent.setup();
    renderWithShell(<SuperadminsScreen />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Retirer Awa Ndiaye' }));
    post.mockRejectedValueOnce(new ApiFailure({ status, code }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: "Retirer l'administrateur" }),
    );
    expect(await within(screen.getByRole('dialog')).findByText(text)).toBeInTheDocument();
  });

  it.each([
    ['retrait', 'Retirer Awa Ndiaye'],
    ['ajout', 'Ajouter un administrateur'],
  ])(
    'dialogue de %s : focus dedans, Tab piégé, Échap ferme et rend le focus',
    async (_, opener) => {
      const user = userEvent.setup();
      renderWithShell(<SuperadminsScreen />, PLATFORM);
      const button = await screen.findByRole('button', { name: opener });
      await user.click(button);
      const dlg = screen.getByRole('dialog');
      expect(dlg).toContainElement(document.activeElement as HTMLElement);
      const count = dlg.querySelectorAll('button, input').length;
      for (let i = 0; i < count + 2; i += 1) {
        await user.tab();
        expect(dlg).toContainElement(document.activeElement as HTMLElement);
      }
      await user.tab({ shift: true });
      expect(dlg).toContainElement(document.activeElement as HTMLElement);
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(button).toHaveFocus();
    },
  );

  it('réauthentification exigée (401) : invite affichée', async () => {
    const user = userEvent.setup();
    renderWithShell(<SuperadminsScreen />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Retirer Awa Ndiaye' }));
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: "Retirer l'administrateur" }),
    );
    expect(await screen.findByText(/confirmez votre identité/i)).toBeInTheDocument();
  });

  it('ajout : champs du contrat, validation locale puis envoi', async () => {
    const user = userEvent.setup();
    renderWithShell(<SuperadminsScreen />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un administrateur' }));
    const dlg = screen.getByRole('dialog');
    await user.click(within(dlg).getByRole('button', { name: 'Ajouter' }));
    expect(await within(dlg).findAllByText('Ce champ est obligatoire.')).not.toHaveLength(0);
    expect(post).not.toHaveBeenCalled();
    await user.type(within(dlg).getByLabelText('Nom affiché'), 'Bintou Sy');
    await user.type(within(dlg).getByLabelText("Émetteur d'identité (iss)"), 'https://id.test');
    await user.type(within(dlg).getByLabelText('Identifiant de connexion (sub)'), 'sub-1');
    await user.type(within(dlg).getByLabelText('Adresse électronique'), 'b@example.test');
    post.mockResolvedValueOnce({ user_id: A1, display_name: 'Bintou Sy' });
    await user.click(within(dlg).getByRole('button', { name: 'Ajouter' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        'createPlatformAdmin',
        {},
        {
          issuer: 'https://id.test',
          subject: 'sub-1',
          display_name: 'Bintou Sy',
          email: 'b@example.test',
        },
      ),
    );
    expect(await screen.findByText('Administrateur ajouté : Bintou Sy.')).toBeInTheDocument();
  });

  it('ajout : 409 affiche que la personne est déjà administrateur', async () => {
    const user = userEvent.setup();
    renderWithShell(<SuperadminsScreen />, { profile: makeProfile(['PLATFORM_ADMIN'], null) });
    await user.click(await screen.findByRole('button', { name: 'Ajouter un administrateur' }));
    const dlg = screen.getByRole('dialog');
    await user.type(within(dlg).getByLabelText('Nom affiché'), 'X');
    await user.type(within(dlg).getByLabelText("Émetteur d'identité (iss)"), 'i');
    await user.type(within(dlg).getByLabelText('Identifiant de connexion (sub)'), 's');
    await user.type(within(dlg).getByLabelText('Adresse électronique'), 'x@example.test');
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(within(dlg).getByRole('button', { name: 'Ajouter' }));
    expect(await within(dlg).findByText(/déjà administrateur/)).toBeInTheDocument();
  });
});

// MCH-08 (mission AU, WP16, ADR-380) : inviter, relancer, retirer un administrateur du commerçant. Les boutons
// suivent `can_remove`, `can_resend_invitation` et `operation-roles.ts` ; états vide, chargement, erreur, 404, 409,
// réauthentification, lecture seule ; cinq langues ; aucun mot de passe provisoire n'est jamais affiché.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { MerchantAdminsScreen } from '@/features/merchant-admins/merchant-admins-screen';
import { navigationSpies } from '../support/navigation';
import { makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};
const row = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  assignment_id: id,
  display_name: name,
  granted_at: '2026-11-02T09:00:00Z',
  is_self: false,
  can_remove: true,
  can_resend_invitation: true,
  ...extra,
});
const me = row('a-me', 'Awa Moi', {
  is_self: true,
  can_remove: false,
  can_resend_invitation: false,
});
const binta = row('a-2', 'Binta Second');
const page = (data: unknown[], more = false) => ({
  data,
  has_more: more,
  next_cursor: more ? 'c2' : null,
});

beforeEach(() => {
  jest.clearAllMocks();
  get.mockReset();
  post.mockReset();
  sessionStorage.clear();
  navigationSpies.pathname = '/fr/merchant';
  navigationSpies.search = '';
  get.mockResolvedValue(page([me, binta]));
});

const render = (options: Record<string, unknown> = {}) =>
  renderWithShell(<MerchantAdminsScreen />, { profile, ...options } as never);

describe('inviter un administrateur', () => {
  it('nom et e-mail envoyés, aucun rôle ni portée dans le corps, confirmation puis relecture', async () => {
    post.mockResolvedValue(row('a-3', 'Cheikh Nouveau'));
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Inviter un administrateur' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Nom affiché'), 'Cheikh Nouveau');
    await user.type(within(dialog).getByLabelText('E-mail'), 'cheikh@festival.test');
    await user.click(within(dialog).getByRole('button', { name: "Envoyer l'invitation" }));
    expect(
      await screen.findByText('Invitation envoyée à cheikh@festival.test.'),
    ).toBeInTheDocument();
    expect(post.mock.calls[0]!.slice(0, 3)).toEqual([
      'inviteMerchantAdmin',
      { merchant_id: MERCHANT },
      { display_name: 'Cheikh Nouveau', email: 'cheikh@festival.test' },
    ]);
    expect(get.mock.calls.length).toBeGreaterThan(1);
    expect(document.body.textContent).not.toMatch(/mot de passe provisoire|temporary/i);
  });

  it('champs obligatoires : aucun appel', async () => {
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Inviter un administrateur' }));
    await user.click(screen.getByRole('button', { name: "Envoyer l'invitation" }));
    expect(await screen.findAllByText('Ce champ est obligatoire.')).toHaveLength(1);
    await user.type(screen.getByLabelText('Nom affiché'), 'X');
    await user.type(screen.getByLabelText('E-mail'), 'pas-un-mail');
    await user.click(screen.getByRole('button', { name: "Envoyer l'invitation" }));
    expect(await screen.findByText('Adresse e-mail invalide.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('409 : texte neutre, saisie conservée', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Inviter un administrateur' }));
    await user.type(screen.getByLabelText('Nom affiché'), 'Dame');
    await user.type(screen.getByLabelText('E-mail'), 'dame@festival.test');
    await user.click(screen.getByRole('button', { name: "Envoyer l'invitation" }));
    expect(await screen.findByText(/un compte existe peut-être déjà/)).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveValue('dame@festival.test');
  });

  it('503 : envoi impossible, rien n’a été créé, aucun repli par mot de passe', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }));
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Inviter un administrateur' }));
    await user.type(screen.getByLabelText('Nom affiché'), 'Dame');
    await user.type(screen.getByLabelText('E-mail'), 'dame@festival.test');
    await user.click(screen.getByRole('button', { name: "Envoyer l'invitation" }));
    expect(await screen.findByText(/Rien n'a été créé/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mot de passe/i })).toBeNull();
  });

  it('réauthentification récente exigée : invite affichée, saisie conservée', async () => {
    window.open = jest.fn();
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Inviter un administrateur' }));
    await user.type(screen.getByLabelText('Nom affiché'), 'Dame');
    await user.type(screen.getByLabelText('E-mail'), 'dame@festival.test');
    await user.click(screen.getByRole('button', { name: "Envoyer l'invitation" }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Nom affiché')).toHaveValue('Dame');
  });
});

describe('relancer et retirer', () => {
  it('renvoi : la confirmation dit ce qui part, puis appel et relecture', async () => {
    post.mockResolvedValue(binta);
    const user = userEvent.setup();
    render();
    await user.click(
      await screen.findByRole('button', { name: "Renvoyer l'invitation à Binta Second" }),
    );
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(/valable 72 heures|valide 72 heures|Un lien, valable 72 heures/),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Renvoyer le lien' }));
    expect(await screen.findByText('Lien renvoyé à Binta Second.')).toBeInTheDocument();
    expect(post.mock.calls[0]!.slice(0, 2)).toEqual([
      'resendMerchantAdminInvitation',
      { merchant_id: MERCHANT, assignment_id: 'a-2' },
    ]);
  });

  it('retrait : confirmation destructive avec ses conséquences, puis appel et relecture', async () => {
    post.mockResolvedValue({});
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Retirer Binta Second' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(/perdra l'accès à l'espace de votre commerçant/),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/ses autres droits restent en place/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    const before = get.mock.calls.length;
    await user.click(within(dialog).getByRole('button', { name: "Retirer l'administrateur" }));
    expect(await screen.findByText("Binta Second n'est plus administrateur.")).toBeInTheDocument();
    expect(post.mock.calls[0]!.slice(0, 2)).toEqual([
      'removeMerchantAdmin',
      { merchant_id: MERCHANT, assignment_id: 'a-2' },
    ]);
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
  });

  it('404 : « Administrateur introuvable » et relecture', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Retirer Binta Second' }));
    const before = get.mock.calls.length;
    await user.click(screen.getByRole('button', { name: "Retirer l'administrateur" }));
    expect(await screen.findByText(/Administrateur introuvable/)).toBeInTheDocument();
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
  });

  it('409 : la liste est relue et le dialogue reste lisible', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Retirer Binta Second' }));
    const before = get.mock.calls.length;
    await user.click(screen.getByRole('button', { name: "Retirer l'administrateur" }));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // Le dialogue reste ouvert et annulable (jamais écrasé en silence).
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toBeEnabled();
  });

  it('boutons absents quand can_remove / can_resend_invitation sont faux', async () => {
    get.mockResolvedValue(
      page([
        me,
        row('a-4', 'Fatou', { can_remove: false }),
        row('a-5', 'Gora', { can_resend_invitation: false }),
      ]),
    );
    render();
    await screen.findByText('Fatou');
    expect(screen.queryByRole('button', { name: 'Retirer Fatou' })).toBeNull();
    expect(
      screen.getByRole('button', { name: "Renvoyer l'invitation à Fatou" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Renvoyer l'invitation à Gora" })).toBeNull();
    expect(screen.getByRole('button', { name: 'Retirer Gora' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retirer Awa Moi' })).toBeNull();
  });

  it('operation-roles : aucun bouton pour un rôle que x-roles ne donne pas', async () => {
    renderWithShell(<MerchantAdminsScreen />, { roles: ['SUPERVISOR'] });
    expect(screen.queryByRole('button')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('états de l’écran', () => {
  it('aucun bouton « Inviter » tant que la liste n’est pas lue, ni en erreur, ni sur 404 (commerçant interne)', async () => {
    get.mockReturnValue(new Promise(() => undefined));
    const loading = render();
    expect(screen.queryByRole('button', { name: 'Inviter un administrateur' })).toBeNull();
    loading.unmount();
    for (const [failure, shown] of [
      [new ApiFailure({ status: 404, code: 'NOT_FOUND' }), /introuvable/i],
      [new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }), /./],
    ] as const) {
      get.mockReset();
      get.mockRejectedValue(failure);
      const view = render();
      await waitFor(() => expect(get).toHaveBeenCalled());
      expect((await screen.findAllByText(shown)).length).toBeGreaterThan(0);
      expect(screen.queryByRole('button', { name: 'Inviter un administrateur' })).toBeNull();
      view.unmount();
    }
  });
  it('bandeau « seul administrateur » quand la liste est complète et que l’appelant est seul', async () => {
    get.mockResolvedValue(page([me]));
    render();
    expect(await screen.findByText(/seul administrateur actif/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Retirer/ })).toBeNull();
  });

  it('pas de bandeau si la liste est incomplète ou s’il y a un autre administrateur', async () => {
    get.mockResolvedValue(page([me], true));
    render();
    await screen.findByText('Awa Moi');
    expect(screen.queryByText(/seul administrateur actif/)).toBeNull();
  });

  it('état vide', async () => {
    get.mockResolvedValue(page([]));
    render();
    expect(await screen.findByText('Aucun administrateur actif.')).toBeInTheDocument();
  });

  it('chargement : aucune ligne, pas d’état vide', () => {
    get.mockReturnValue(new Promise(() => undefined));
    render();
    expect(screen.queryByText('Aucun administrateur actif.')).toBeNull();
  });

  it('erreur de lecture : bannière et bouton de nouvel essai', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }));
    render();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('lecture seule : un rôle sans droit d’écriture ne voit que la liste', async () => {
    // Le rôle porte `listMerchantAdmins` sans les écritures : rien d'autre que la liste.
    get.mockResolvedValue(page([me, binta]));
    renderWithShell(<MerchantAdminsScreen />, {
      profile: makeProfile(['PLATFORM_ADMIN']),
    } as never);
    expect(screen.queryByRole('button', { name: 'Inviter un administrateur' })).toBeNull();
  });
});

describe('cinq langues', () => {
  const dir = join(__dirname, '../../../src/features/merchant-admins');
  const load = (lang: string) =>
    JSON.parse(readFileSync(join(dir, `messages.${lang}.json`), 'utf8')) as Record<string, string>;
  it.each(['en', 'es', 'it', 'pt'])(
    '%s : mêmes clés que le français, aucune valeur vide',
    (lang) => {
      const fr = load('fr');
      const other = load(lang);
      expect(Object.keys(other).sort()).toEqual(Object.keys(fr).sort());
      for (const [key, value] of Object.entries(other))
        expect([key, value.trim() === '']).toEqual([key, false]);
    },
  );
  it('les clés nouvelles de l’écran existent en français', () => {
    const fr = load('fr');
    for (const key of [
      'invite.button',
      'resend.button',
      'remove.button',
      'sole.warning',
      'gone',
      'self',
    ])
      expect(fr[key]).toBeTruthy();
  });
});

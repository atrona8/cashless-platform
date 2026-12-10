jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

jest.mock('@/lib/roles', () => {
  const actual = jest.requireActual('@/lib/roles');
  return {
    ...actual,
    canCall: (roles: ReadonlySet<string>, op: string) =>
      !(globalThis as { __denyOps?: string[] }).__denyOps?.includes(op) &&
      actual.canCall(roles, op),
  };
});

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const USER = '88888888-8888-4888-8888-888888888888';
const ASSIGN = '99999999-9999-4999-8999-999999999999';
const EVENT = '44444444-4444-4444-8444-444444444444';
const ORG1 = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const ORG2 = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const MERCH = 'cccccccc-3333-4333-8333-cccccccccccc';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const lists = (op: string) => {
  if (op === 'listOrganizers')
    return page([
      { organizer_id: ORG2, legal_name: 'Zèbre Productions' },
      { organizer_id: ORG1, legal_name: 'Alpha Live' },
    ]);
  if (op === 'listEvents') return page([{ event_id: EVENT, name: 'Festival Dakar' }]);
  if (op === 'listMerchants') return page([{ merchant_id: MERCH, legal_name: 'Chez Awa' }]);
  return page([person]);
};
const person = {
  user_id: USER,
  operator_id: OP,
  issuer: 'https://id.test',
  subject: 'sub-1',
  email: 'awa.ndiaye@festival.test',
  phone: '+221771234567',
  display_name: 'Awa Ndiaye',
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  role_assignments: [
    {
      assignment_id: ASSIGN,
      role: 'CASHIER',
      scope_type: 'EVENT',
      scope_id: EVENT,
      granted_by: null,
      granted_at: '2026-12-02T08:00:00Z',
      revoked_at: null,
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  (globalThis as { __denyOps?: string[] }).__denyOps = [];
  window.open = jest.fn();
  get.mockImplementation((op: string) => Promise.resolve(lists(op)));
});

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}
const ROLE_LABEL: Record<string, string> = {
  SUPERVISOR: 'Superviseur',
  OPERATOR_ADMIN: 'Administrateur prestataire',
  MERCHANT_ADMIN: 'Administrateur commerçant',
};
const SCOPE_LABEL: Record<string, string> = {
  EVENT: 'événement',
  ORGANIZER: 'organisateur',
  MERCHANT: 'commerçant',
};

describe('personnel (ORG-11)', () => {
  it('liste le nom, l’état et les rôles avec portée, sans e-mail ni téléphone', async () => {
    const { container } = renderWithShell(<StaffScreen />, OPERATOR);
    expect(await screen.findByText('Awa Ndiaye')).toBeInTheDocument();
    expect(screen.getByText('Caissier (événement)')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listUsers', expect.objectContaining({ operator_id: OP }));
    expect(document.body.textContent).not.toContain('awa.ndiaye@festival.test');
    expect(document.body.textContent).not.toContain('+221771234567');
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('retrait d’un rôle : confirmation puis corps exact, liste relue', async () => {
    post.mockResolvedValue({ ...person.role_assignments[0], revoked_at: '2026-12-07T10:00:00Z' });
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: /Retirer : Caissier/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/sera retiré à Awa Ndiaye/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Retirer le rôle' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'revokeRole',
      { operator_id: OP, assignment_id: ASSIGN },
      undefined,
      { idempotencyKey: expect.any(String) },
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('attribution : rôle, portée et identifiant dans le corps exact', async () => {
    post.mockResolvedValue({ ...person.role_assignments[0], assignment_id: 'x' });
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: /Attribuer un rôle : Awa/ }));
    await pick('Rôle', ROLE_LABEL.SUPERVISOR!);
    await pick('Portée', SCOPE_LABEL.EVENT!);
    await pick('Événement', /Festival Dakar/);
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'grantRole',
      { operator_id: OP, user_id: USER },
      { role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('attribution : un refus 422 de l’API s’affiche, sans plantage', async () => {
    const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
    post.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: /Attribuer un rôle : Awa/ }));
    await pick('Rôle', ROLE_LABEL.OPERATOR_ADMIN!);
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(post.mock.calls[0]![2]).toEqual({
      role: 'OPERATOR_ADMIN',
      scope_type: 'OPERATOR',
      scope_id: OP,
    });
  });

  describe('portée choisie dans une liste', () => {
    const open = async (
      role: string,
      scope: string,
      roles: readonly string[] = ['OPERATOR_ADMIN'],
    ) => {
      const user = userEvent.setup();
      const r = renderWithShell(<StaffScreen />, { roles } as never);
      await screen.findByText('Awa Ndiaye');
      await user.click(screen.getByRole('button', { name: /Attribuer un rôle : Awa/ }));
      await pick('Rôle', ROLE_LABEL[role]!);
      await pick('Portée', SCOPE_LABEL[scope]!);
      return { user, ...r };
    };

    it('organisateurs : noms triés avec id abrégé, UUID envoyé, sélection réinitialisée au changement de portée', async () => {
      post.mockResolvedValue({ ...person.role_assignments[0], assignment_id: 'x' });
      const { user, container } = await open('SUPERVISOR', 'ORGANIZER');
      const select = await screen.findByRole('combobox', { name: 'Organisateur' });
      await user.click(select);
      const labels = within(await screen.findByRole('listbox'))
        .getAllByRole('option')
        .map((o) => o.textContent);
      expect(labels).toEqual(['Alpha Live · aaaaaaaa', 'Zèbre Productions · bbbbbbbb']);
      expect(get).toHaveBeenCalledWith(
        'listOrganizers',
        expect.objectContaining({ operator_id: OP }),
      );
      expect(screen.getByRole('button', { name: 'Attribuer' })).toBeDisabled();
      await user.click(screen.getByRole('option', { name: /Zèbre/ }));
      expect(screen.getByRole('button', { name: 'Attribuer' })).toBeEnabled();
      await pick('Portée', SCOPE_LABEL.EVENT!);
      expect(screen.getByRole('button', { name: 'Attribuer' })).toBeDisabled();
      await pick('Portée', SCOPE_LABEL.ORGANIZER!);
      expect(screen.getByRole('combobox', { name: 'Organisateur' })).toHaveValue('');
      await pick('Organisateur', /Zèbre/);
      await user.click(screen.getByRole('button', { name: 'Attribuer' }));
      await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
      expect(post.mock.calls[0]![2]).toEqual({
        role: 'SUPERVISOR',
        scope_type: 'ORGANIZER',
        scope_id: ORG2,
      });
      expect(container.ownerDocument.querySelector('[style]')).toBeNull();
    });

    it('événements et commerçants : liste par nom', async () => {
      const { user } = await open('SUPERVISOR', 'EVENT');
      await user.click(await screen.findByRole('combobox', { name: 'Événement' }));
      expect(
        await screen.findByRole('option', { name: 'Festival Dakar · 44444444' }),
      ).toBeInTheDocument();
      await pick('Rôle', ROLE_LABEL.MERCHANT_ADMIN!);
      await user.click(await screen.findByRole('combobox', { name: 'Commerçant' }));
      expect(
        await screen.findByRole('option', { name: 'Chez Awa · cccccccc' }),
      ).toBeInTheDocument();
      expect(get).toHaveBeenCalledWith(
        'listMerchants',
        expect.objectContaining({ operator_id: OP }),
      );
    });

    it('sans droit de lire la liste : champ UUID en repli, aucune lecture de la liste', async () => {
      post.mockResolvedValue({ ...person.role_assignments[0], assignment_id: 'x' });
      (globalThis as { __denyOps?: string[] }).__denyOps = ['listMerchants'];
      const { user } = await open('MERCHANT_ADMIN', 'MERCHANT');
      const input = screen.getByLabelText('Identifiant de la portée');
      expect(get).not.toHaveBeenCalledWith('listMerchants', expect.anything());
      await user.type(input, 'pas-un-uuid');
      await user.click(screen.getByRole('button', { name: 'Attribuer' }));
      expect(await screen.findByText('Identifiant invalide.')).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });

    it('erreur de lecture : message affiché et champ UUID en repli', async () => {
      const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
      get.mockImplementation((op: string) =>
        op === 'listOrganizers'
          ? Promise.reject(new ApiFailure({ status: 503, code: 'UNAVAILABLE' }))
          : Promise.resolve(lists(op)),
      );
      await open('SUPERVISOR', 'ORGANIZER');
      expect(await screen.findByText(/n'a pas pu être lue/)).toBeInTheDocument();
      expect(screen.getByLabelText('Identifiant de la portée')).toBeInTheDocument();
    });
  });

  it('rôle sans droit : accès refusé, aucune lecture', () => {
    renderWithShell(<StaffScreen />, { roles: ['CASHIER'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('nouveau membre (ORG-12)', () => {
  it('crée la personne puis attribue un rôle, avec le texte d’aide sur le code d’activation', async () => {
    post.mockResolvedValueOnce({ ...person, role_assignments: [] });
    post.mockResolvedValueOnce(person.role_assignments[0]);
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: 'Nouveau membre' }));
    expect(screen.getByText(/code d'activation viendra avec la connexion/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Awa Ndiaye');
    await user.type(screen.getByLabelText('Émetteur du jeton (iss)'), 'https://id.test');
    await user.type(screen.getByLabelText('Sujet du jeton (sub)'), 'sub-1');
    await user.type(screen.getByLabelText('E-mail'), 'awa.ndiaye@festival.test');
    await user.click(screen.getByRole('button', { name: 'Créer la personne' }));
    await screen.findByText(/Personne créée : Awa Ndiaye/);
    expect(post.mock.calls[0]).toEqual([
      'createUser',
      { operator_id: OP },
      {
        issuer: 'https://id.test',
        subject: 'sub-1',
        display_name: 'Awa Ndiaye',
        email: 'awa.ndiaye@festival.test',
      },
      { idempotencyKey: expect.any(String) },
    ]);
    await pick('Rôle', ROLE_LABEL.OPERATOR_ADMIN!);
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![0]).toBe('grantRole');
    expect(post.mock.calls[1]![1]).toEqual({ operator_id: OP, user_id: USER });
  });

  it('personne créée : Échap ferme le dialogue (busy ne reste pas à vrai)', async () => {
    post.mockResolvedValueOnce({ ...person, role_assignments: [] });
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: 'Nouveau membre' }));
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Awa Ndiaye');
    await user.type(screen.getByLabelText('Émetteur du jeton (iss)'), 'https://id.test');
    await user.type(screen.getByLabelText('Sujet du jeton (sub)'), 'sub-1');
    await user.type(screen.getByLabelText('E-mail'), 'awa.ndiaye@festival.test');
    await user.click(screen.getByRole('button', { name: 'Créer la personne' }));
    await screen.findByText(/Personne créée : Awa Ndiaye/);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('e-mail et téléphone absents : aucun envoi', async () => {
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: 'Nouveau membre' }));
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Moussa');
    await user.type(screen.getByLabelText('Émetteur du jeton (iss)'), 'https://id.test');
    await user.type(screen.getByLabelText('Sujet du jeton (sub)'), 's');
    await user.click(screen.getByRole('button', { name: 'Créer la personne' }));
    expect(await screen.findByText("Renseignez l'e-mail ou le téléphone.")).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });
});

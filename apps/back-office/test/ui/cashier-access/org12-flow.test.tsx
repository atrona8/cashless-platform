jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

// ORG-12 : createUser (sans rôle) -> grantRole (CASHIER, EVENT) -> resendCashierAccess, un appel par étape.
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
const USER = '88888888-8888-4888-8888-888888888888';
const EVENT = '44444444-4444-4444-8444-444444444444';
const CODE = '48271950';
const person = {
  user_id: USER,
  operator_id: OP,
  display_name: 'Awa Caisse',
  status: 'ACTIVE',
  role_assignments: [],
};
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });

beforeEach(() => {
  jest.resetAllMocks();
  (globalThis as { __denyOps?: string[] }).__denyOps = [];
  window.localStorage.clear();
  window.sessionStorage.clear();
  get.mockImplementation(async (op: string) =>
    op === 'listEvents'
      ? page([{ event_id: EVENT, name: 'Festival Dakar', status: 'ACTIVE' }])
      : page([]),
  );
});

async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

/** Crée la personne (option avancée) et lui attribue CASHIER sur l'événement. */
async function createAndGrant(): Promise<void> {
  const user = userEvent.setup();
  renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
  await user.click(await screen.findByRole('button', { name: 'Nouveau membre' }));
  await user.click(
    screen.getByRole('button', { name: "Personne déjà inscrite sur le serveur d'identité" }),
  );
  await user.type(screen.getByLabelText("Nom d'affichage"), 'Awa Caisse');
  await user.type(screen.getByLabelText('Émetteur du jeton (iss)'), 'https://id.test');
  await user.type(screen.getByLabelText('Sujet du jeton (sub)'), 'sub-1');
  await user.type(screen.getByLabelText('E-mail'), 'awa@festival.test');
  await user.click(screen.getByRole('button', { name: 'Créer la personne' }));
  await screen.findByText(/Personne créée : Awa Caisse/);
  await pick('Rôle', 'Caissier');
  await pick('Portée', 'événement');
  await pick('Événement', /Festival Dakar/);
  await user.click(screen.getByRole('button', { name: 'Attribuer' }));
}

describe('ORG-12 : enchaînement de la création d un caissier', () => {
  it('createUser, grantRole puis resendCashierAccess ; le code est affiché une fois', async () => {
    post.mockResolvedValueOnce(person);
    post.mockResolvedValueOnce({ role: 'CASHIER', scope_type: 'EVENT', scope_id: EVENT });
    post.mockResolvedValueOnce({ user_id: USER, code: CODE, expires_at: '2026-12-20T12:00:00Z' });
    await createAndGrant();
    await userEvent.click(await screen.findByRole('button', { name: 'Émettre le code' }));
    expect(await screen.findByTestId('cashier-code')).toHaveTextContent(CODE);
    expect(post.mock.calls.map((c) => c[0])).toEqual([
      'createUser',
      'grantRole',
      'resendCashierAccess',
    ]);
    expect(post.mock.calls[0]![2]).not.toHaveProperty('role');
    expect(post.mock.calls[2]![1]).toEqual({ operator_id: OP, user_id: USER });
    await userEvent.click(screen.getByRole('button', { name: "J'ai transmis le code" }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.body.textContent).not.toContain(CODE);
  });

  it('SMS ou e-mail : « envoyé », aucun code affiché', async () => {
    post.mockResolvedValueOnce(person);
    post.mockResolvedValueOnce({ role: 'CASHIER', scope_type: 'EVENT', scope_id: EVENT });
    post.mockResolvedValueOnce({ user_id: USER });
    await createAndGrant();
    await userEvent.click(await screen.findByRole('button', { name: 'Émettre le code' }));
    expect(await screen.findByText(/envoyé à Awa Caisse/)).toBeVisible();
    expect(screen.queryByTestId('cashier-code')).toBeNull();
  });

  it('un autre rôle que CASHIER : pas d envoi d accès', async () => {
    post.mockResolvedValueOnce(person);
    post.mockResolvedValueOnce({ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT });
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Nouveau membre' }));
    await user.click(
      screen.getByRole('button', { name: "Personne déjà inscrite sur le serveur d'identité" }),
    );
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Awa Caisse');
    await user.type(screen.getByLabelText('Émetteur du jeton (iss)'), 'https://id.test');
    await user.type(screen.getByLabelText('Sujet du jeton (sub)'), 'sub-1');
    await user.type(screen.getByLabelText('E-mail'), 'awa@festival.test');
    await user.click(screen.getByRole('button', { name: 'Créer la personne' }));
    await screen.findByText(/Personne créée/);
    await pick('Rôle', 'Superviseur');
    await pick('Portée', 'événement');
    await pick('Événement', /Festival Dakar/);
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('button', { name: 'Émettre le code' })).toBeNull();
  });

  it('échec de la dernière étape : aucun code, aucune reprise silencieuse', async () => {
    post.mockResolvedValueOnce(person);
    post.mockResolvedValueOnce({ role: 'CASHIER', scope_type: 'EVENT', scope_id: EVENT });
    post.mockRejectedValueOnce(new ApiFailure({ status: 429, code: 'RATE_LIMITED' }));
    await createAndGrant();
    await userEvent.click(await screen.findByRole('button', { name: 'Émettre le code' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('cashier-code')).toBeNull();
    expect(post).toHaveBeenCalledTimes(3);
  });

  it('sans le droit resendCashierAccess : le dialogue se ferme, aucun envoi d accès', async () => {
    (globalThis as { __denyOps?: string[] }).__denyOps = ['resendCashierAccess'];
    post.mockResolvedValueOnce(person);
    post.mockResolvedValueOnce({ role: 'CASHIER', scope_type: 'EVENT', scope_id: EVENT });
    await createAndGrant();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Émettre le code' })).toBeNull();
    expect(post.mock.calls.map((c) => c[0])).toEqual(['createUser', 'grantRole']);
  });
});

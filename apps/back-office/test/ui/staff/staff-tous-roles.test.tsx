// Personnel pour chaque rôle d'administration : la plateforme choisit un prestataire puis crée un administrateur
// prestataire ; OPERATOR_ADMIN peut attribuer PERSONALIZER ; ORGANIZER_ADMIN est inchangé. L'API reste l'arbitre.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { grantableFor } from '@/features/staff/role-scope';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OP2 = '55555555-5555-4555-8555-555555555555';
const NEW_USER = '77777777-7777-4777-8777-777777777777';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const person = (user_id: string, display_name: string) => ({
  user_id,
  operator_id: OP2,
  issuer: 'https://id.test',
  subject: `sub-${user_id}`,
  display_name,
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  managed: true,
  can_disable: true,
  role_assignments: [],
});

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string, params?: { operator_id?: string }) => {
    if (op === 'listOperators')
      return page([
        { operator_id: OP, legal_name: 'Alpha Services' },
        { operator_id: OP2, legal_name: 'Bamboo Events' },
      ]);
    if (op === 'listUsers')
      return page(
        params?.operator_id === OP2 ? [person('88888888-8888-4888-8888-888888888888', 'Awa')] : [],
      );
    return page([]);
  });
});

async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('personnel : plateforme', () => {
  it('sans prestataire dans le profil : choix du prestataire, puis liste et création', async () => {
    post.mockImplementation(async (op: string) =>
      op === 'createStaffAccount'
        ? {
            user: person(NEW_USER, 'Moussa'),
            login: 'moussa@test',
            temporary_password: 'Tmp-pass-1',
          }
        : { assignment_id: 'x' },
    );
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    expect(await screen.findByText(/Choisissez un prestataire/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nouveau membre' })).toBeNull();
    await pick('Prestataire', /Bamboo Events/);
    expect(await screen.findByText('Awa')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listUsers', expect.objectContaining({ operator_id: OP2 }));

    await user.click(screen.getByRole('button', { name: 'Nouveau membre' }));
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Moussa');
    await user.type(screen.getByLabelText('Téléphone (format +221…)'), '+221771234567');
    await user.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(await screen.findByTestId('staff-temporary-password')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(
      'createStaffAccount',
      { operator_id: OP2 },
      { display_name: 'Moussa', phone: '+221771234567' },
      { idempotencyKey: expect.any(String) },
    );

    // Seul rôle attribué par la plateforme : administrateur prestataire, portée prestataire du prestataire choisi.
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post).toHaveBeenLastCalledWith(
      'grantRole',
      { operator_id: OP2, user_id: NEW_USER },
      { role: 'OPERATOR_ADMIN', scope_type: 'OPERATOR', scope_id: OP2 },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('avec un prestataire dans le profil : comportement inchangé, pas de choix', async () => {
    renderWithShell(<StaffScreen />, { roles: ['PLATFORM_ADMIN'], operatorId: OP });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('listUsers', expect.objectContaining({ operator_id: OP })),
    );
    expect(screen.queryByRole('combobox', { name: 'Prestataire' })).toBeNull();
    expect(get).not.toHaveBeenCalledWith('listOperators', expect.anything());
  });
});

describe('personnel : rôles attribuables', () => {
  it('OPERATOR_ADMIN peut attribuer PERSONALIZER sur le prestataire', () => {
    expect(grantableFor(new Set(['OPERATOR_ADMIN'])).PERSONALIZER).toEqual(['OPERATOR']);
  });

  it('OPERATOR_ADMIN : niveau direct seulement, jamais SUPERVISOR, CASHIER ni MERCHANT_ADMIN', () => {
    expect(Object.keys(grantableFor(new Set(['OPERATOR_ADMIN']))).sort()).toEqual([
      'OPERATOR_ADMIN',
      'ORGANIZER_ADMIN',
      'PERSONALIZER',
    ]);
  });

  it('SUPERVISOR et CASHIER : portée EVENT seule, jamais ORGANIZER', () => {
    const offer = grantableFor(new Set(['ORGANIZER_ADMIN']));
    expect(offer.SUPERVISOR).toEqual(['EVENT']);
    expect(offer.CASHIER).toEqual(['EVENT']);
    for (const scopes of Object.values(
      grantableFor(new Set(['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'])),
    )) {
      expect(scopes).not.toContain('PLATFORM');
    }
  });

  it('ORGANIZER_ADMIN : inchangé, sans PERSONALIZER ni OPERATOR_ADMIN', () => {
    expect(Object.keys(grantableFor(new Set(['ORGANIZER_ADMIN']))).sort()).toEqual([
      'CASHIER',
      'MERCHANT_ADMIN',
      'SUPERVISOR',
    ]);
  });

  it('OPERATOR_ADMIN voit « Personnalisateur » dans le formulaire d’attribution', async () => {
    get.mockImplementation(async (op: string) =>
      op === 'listUsers' ? page([person('88888888-8888-4888-8888-888888888888', 'Awa')]) : page([]),
    );
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa');
    await user.click(screen.getByRole('button', { name: /Attribuer un rôle : Awa/ }));
    await user.click(await screen.findByRole('combobox', { name: 'Rôle' }));
    expect(await screen.findByRole('option', { name: 'Personnalisateur' })).toBeInTheDocument();
  });
});

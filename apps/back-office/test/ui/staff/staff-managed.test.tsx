// Liste « Utilisateurs » : marque « Géré par moi » / « Lecture seule », filtres locaux, lecture seule sans bouton.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const asg = (id: string, role: string, managed: boolean, scope_type = 'EVENT') => ({
  assignment_id: id,
  role,
  scope_type,
  scope_id: '44444444-4444-4444-8444-444444444444',
  granted_by: null,
  granted_at: '2026-12-02T08:00:00Z',
  revoked_at: null,
  managed,
});
const person = (id: string, name: string, managed: boolean, role: string, status = 'ACTIVE') => ({
  user_id: id,
  operator_id: OP,
  issuer: 'i',
  subject: id,
  display_name: name,
  status,
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  managed,
  can_disable: managed,
  role_assignments: [asg(`a-${id}`, role, managed)],
});
const USERS = [
  person('11111111-1111-4111-8111-111111111111', 'Awa Gérée', true, 'CASHIER'),
  person('22222222-2222-4222-8222-222222222222', 'Boubacar Lecture', false, 'SUPERVISOR'),
  person(
    '33333333-3333-4333-8333-333333333333',
    'Cheikh Désactivé',
    true,
    'SUPERVISOR',
    'DISABLED',
  ),
];
beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) => (op === 'listUsers' ? page(USERS) : page([])));
});
const names = (): string[] =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0]!.textContent ?? '');
async function pick(name: string, option: string | RegExp): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('liste Utilisateurs : gestion et filtres', () => {
  it('chaque personne est marquée « Géré par moi » ou « Lecture seule »', async () => {
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Gérée');
    const row = (n: string) => screen.getByText(n).closest('tr') as HTMLElement;
    expect(within(row('Awa Gérée')).getAllByText('Géré par moi').length).toBeGreaterThan(0);
    expect(within(row('Boubacar Lecture')).getAllByText('Lecture seule').length).toBeGreaterThan(0);
  });

  it('lecture seule : aucun bouton d’écriture (attribuer, retirer, code d’activation)', async () => {
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Boubacar Lecture');
    expect(screen.queryByRole('button', { name: /Attribuer un rôle : Boubacar/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Retirer : .* — Boubacar/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Code d.activation : Boubacar/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Attribuer un rôle : Awa/ })).toBeInTheDocument();
  });

  it('filtres locaux : géré par moi, lecture seule, rôle, état', async () => {
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Gérée');
    expect(names()).toHaveLength(3);
    await pick('Filtrer par gestion', 'Lecture seule');
    expect(names()).toEqual(['Boubacar Lecture']);
    await pick('Filtrer par gestion', 'Géré par moi');
    expect(names()).toEqual(['Awa Gérée', 'Cheikh Désactivé']);
    await pick('Filtrer par état', 'Désactivé');
    expect(names()).toEqual(['Cheikh Désactivé']);
    await pick('Filtrer par état', 'Tous');
    await pick('Filtrer par rôle', 'Caissier');
    expect(names()).toEqual(['Awa Gérée']);
    // Les filtres sont locaux : aucune relecture de l'API.
    expect(get.mock.calls.filter((c) => c[0] === 'listUsers')).toHaveLength(1);
  });
});

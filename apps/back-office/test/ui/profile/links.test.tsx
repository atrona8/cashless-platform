jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { CustomerWalletScreen } from '@/features/customer-wallet/customer-wallet-screen';
import { StaffScreen } from '@/features/staff/staff-screen';
import { AccountScreen } from '@/features/account/account-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const OTHER = '88888888-8888-4888-8888-888888888888';
const member = {
  user_id: OTHER,
  operator_id: OP,
  issuer: 'https://id.test',
  subject: 's',
  display_name: 'Awa Ndiaye',
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  role_assignments: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) =>
    op === 'listUsers'
      ? { data: [member], has_more: false, next_cursor: null }
      : { data: [], has_more: false, next_cursor: null },
  );
});

describe('liens vers les profils', () => {
  it('OPERATOR_ADMIN voit « Profil » sur la ligne d’une autre personne, vers une adresse sans donnée', async () => {
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    const link = await screen.findByRole('link', { name: 'Profil : Awa Ndiaye' });
    expect(link.getAttribute('href')).toBe(`/fr/profiles/staff/${OTHER}`);
  });

  it('ORGANIZER_ADMIN (droit de lister, pas de lire un profil nominatif) : aucun lien', async () => {
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('link', { name: /Profil/ })).toBeNull();
  });

  it('Mon compte : lien « Mon profil » pour le personnel', () => {
    renderWithShell(<AccountScreen issuer="https://id.test/realms/x" />, { roles: ['CASHIER'] });
    expect(screen.getByRole('link', { name: 'Mon profil' }).getAttribute('href')).toBe(
      '/fr/account/profile',
    );
  });
});

describe('fiche festivalier depuis la recherche par numéro (E13)', () => {
  const CUS = '99999999-9999-4999-8999-999999999999';
  const result = (customer_id: string | null) => ({
    masked_phone: '+221 77 *** ** 12',
    customer_id,
    wallets: [],
  });
  const run = async (customer_id: string | null) => {
    const { bffPost } = jest.requireMock('@/lib/api/bff-client') as { bffPost: jest.Mock };
    bffPost.mockResolvedValue(result(customer_id));
    renderWithShell(<CustomerWalletScreen />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.type(screen.getByLabelText(/Numéro/), '+221771234512');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    await screen.findByText('+221 77 *** ** 12');
  };
  it('customer_id présent : lien « Profil » vers la fiche, identifiant seul dans l’adresse', async () => {
    await run(CUS);
    expect(screen.getByRole('link', { name: 'Profil' }).getAttribute('href')).toBe(
      `/fr/profiles/customer/${CUS}`,
    );
  });
  it('customer_id nul : aucun lien', async () => {
    await run(null);
    expect(screen.queryByRole('link', { name: 'Profil' })).toBeNull();
  });
});

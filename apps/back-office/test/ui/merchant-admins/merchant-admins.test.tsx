jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { navigationSpies } from '../support/navigation';
import { makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};
const page = (data: unknown[], more = false) => ({
  data,
  has_more: more,
  next_cursor: more ? 'c2' : null,
});
beforeEach(() => {
  jest.clearAllMocks();
  get.mockReset();
  sessionStorage.clear();
  navigationSpies.pathname = '/fr/merchant';
  navigationSpies.search = '';
});

import { MerchantAdminsScreen } from '@/features/merchant-admins/merchant-admins-screen';

describe('Administrateurs du commerçant (MCH-08)', () => {
  it('nom et date seulement, sans action, filtré au commerçant', async () => {
    get.mockResolvedValue(
      page([
        { display_name: 'Awa Diop', granted_at: '2026-11-02T09:00:00Z' },
        { display_name: 'Moussa Fall', granted_at: '2026-11-05T09:00:00Z' },
      ]),
    );
    const { container } = renderWithShell(<MerchantAdminsScreen />, { profile });
    expect(await screen.findByText('Awa Diop')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listMerchantAdmins',
      expect.objectContaining({ merchant_id: MERCHANT }),
    );
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('liste vide expliquée', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<MerchantAdminsScreen />, { profile });
    expect(await screen.findByText('Aucun administrateur actif.')).toBeInTheDocument();
  });

  it('sans commerçant : message, aucune lecture', () => {
    renderWithShell(<MerchantAdminsScreen />, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.getByText(/Aucun commerçant n'est rattaché/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('un autre rôle ne voit pas l’écran', () => {
    renderWithShell(<MerchantAdminsScreen />, { roles: ['SUPERVISOR'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Administrateurs de mon commerce' })).toBeNull();
  });

  it('en anglais', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<MerchantAdminsScreen />, { profile, locale: 'en' });
    expect(await screen.findByText('No active administrator.')).toBeInTheDocument();
  });
});

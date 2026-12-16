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
const row = (id: string, name: string, at: string, extra: Record<string, unknown> = {}) => ({
  assignment_id: id,
  display_name: name,
  granted_at: at,
  is_self: false,
  can_remove: true,
  can_resend_invitation: true,
  ...extra,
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
  it('nom, date et « (vous) », aucune action sur une ligne sans droit, filtré au commerçant', async () => {
    get.mockResolvedValue(
      page([
        row('a-1', 'Awa Diop', '2026-11-02T09:00:00Z', {
          is_self: true,
          can_remove: false,
          can_resend_invitation: false,
        }),
        row('a-2', 'Moussa Fall', '2026-11-05T09:00:00Z', {
          can_remove: false,
          can_resend_invitation: false,
        }),
      ]),
    );
    const { container } = renderWithShell(<MerchantAdminsScreen />, { profile });
    expect(await screen.findByText('Awa Diop')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listMerchantAdmins',
      expect.objectContaining({ merchant_id: MERCHANT }),
    );
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
    expect(screen.getByText('(vous)')).toBeInTheDocument();
    // Seul « Inviter un administrateur » : aucune ligne n'offre de relance ni de retrait (indicateurs à faux).
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Inviter un administrateur',
    ]);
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

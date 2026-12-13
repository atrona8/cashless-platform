jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { ProfileReminder } from '@/features/profile/profile-reminder';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const profile = (complete: boolean) => ({
  birth_date: null,
  sex: null,
  city: null,
  district: null,
  has_photo: false,
  complete,
  updated_at: null,
  phone: null,
  phone_verified: false,
});
const Page = () => (
  <>
    <ProfileReminder />
    <button type="button">Continuer le travail</button>
  </>
);

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
});

describe('invitation non bloquante', () => {
  it('profil incomplet : bandeau avec lien ; la page reste utilisable ; « Plus tard » le masque pour la session', async () => {
    get.mockResolvedValue(profile(false));
    renderWithShell(<Page />, { roles: ['CASHIER'] });
    const link = await screen.findByRole('link', { name: 'Compléter mon profil' });
    expect(link.getAttribute('href')).toBe('/fr/account/profile');
    expect(screen.getByRole('button', { name: 'Continuer le travail' })).toBeEnabled();
    expect(document.querySelector('[aria-modal]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Plus tard' }));
    expect(screen.queryByRole('link', { name: 'Compléter mon profil' })).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('masqué après « Plus tard » même après un nouveau montage', async () => {
    get.mockResolvedValue(profile(false));
    const first = renderWithShell(<Page />, { roles: ['CASHIER'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Plus tard' }));
    first.unmount();
    renderWithShell(<Page />, { roles: ['CASHIER'] });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('link', { name: 'Compléter mon profil' })).toBeNull();
  });

  it('profil complet : aucune invitation', async () => {
    get.mockResolvedValue(profile(true));
    const { queryClient } = renderWithShell(<Page />, { roles: ['CASHIER'] });
    await waitFor(() =>
      expect(queryClient.getQueryState(['getMyStaffUserProfile'])?.status).toBe('success'),
    );
    expect(screen.queryByRole('link', { name: 'Compléter mon profil' })).toBeNull();
  });

  it('erreur de lecture : rien n’est affiché', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 503, code: 'UNAVAILABLE' }));
    const { queryClient } = renderWithShell(<Page />, { roles: ['CASHIER'] });
    await waitFor(() =>
      expect(queryClient.getQueryState(['getMyStaffUserProfile'])?.status).toBe('error'),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Compléter mon profil' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Continuer le travail' })).toBeInTheDocument();
  });
});

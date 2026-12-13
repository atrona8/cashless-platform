jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { SupportProfileScreen } from '@/features/profile/support-profile-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const ID = '55555555-5555-4555-8555-555555555555';
const OP = '11111111-1111-4111-8111-111111111111';
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const staffProfile = {
  birth_date: '1991-02-03',
  sex: 'FEMALE',
  city: 'Thiès',
  district: 'Centre',
  has_photo: true,
  complete: true,
  updated_at: '2026-12-01T10:00:00Z',
  phone: '+221771234567',
  phone_verified: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) =>
    op.endsWith('Photo') ? { media_type: 'image/png', data_base64: PNG } : staffProfile,
  );
});

describe('fiche du support', () => {
  it('la mention précède la lecture : rien n’est lu avant le clic', async () => {
    renderWithShell(<SupportProfileScreen kind="staff" id={ID} />, { roles: ['OPERATOR_ADMIN'] });
    expect(screen.getByText(/Cette consultation est enregistrée/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Afficher le profil' }));
    expect(await screen.findByText('Thiès')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getStaffUserProfile', { user_id: ID });
  });

  it('affiche profil, numéro et photo (URL data:), sans donnée du profil dans une requête', async () => {
    renderWithShell(<SupportProfileScreen kind="staff" id={ID} />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(screen.getByRole('button', { name: 'Afficher le profil' }));
    expect(await screen.findByText('+221771234567 (Vérifié)')).toBeInTheDocument();
    const img = await screen.findByAltText('Photo de profil');
    expect(img.getAttribute('src')).toBe(`data:image/png;base64,${PNG}`);
    expect(get).toHaveBeenCalledWith('getStaffUserProfilePhoto', { user_id: ID });
    for (const c of get.mock.calls) expect(JSON.stringify(c)).not.toMatch(/Thiès|1991|\+221/);
  });

  it('festivalier : pas de numéro, opération du festivalier', async () => {
    get.mockImplementation(async () => ({ ...staffProfile, has_photo: false, phone: undefined }));
    renderWithShell(<SupportProfileScreen kind="customer" id={ID} />, {
      roles: ['OPERATOR_ADMIN'],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Afficher le profil' }));
    await screen.findByText('Thiès');
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('getCustomerUserProfile', { customer_id: ID });
    expect(screen.queryByText('Numéro actuel')).toBeNull();
  });

  it('plateforme : opérations par le prestataire du chemin', async () => {
    renderWithShell(<SupportProfileScreen kind="staff" id={ID} operator={OP} />, {
      profile: {
        user_id: '22222222-2222-4222-8222-222222222222',
        display_name: 'P',
        operator_id: null,
        assignments: [{ role: 'PLATFORM_ADMIN', scope_type: 'PLATFORM', scope_id: null }],
      },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Afficher le profil' }));
    await screen.findByText('Thiès');
    expect(get).toHaveBeenCalledWith('getOperatorStaffUserProfile', {
      operator_id: OP,
      user_id: ID,
    });
  });

  it('plateforme sans prestataire : fiche introuvable, aucune lecture', () => {
    renderWithShell(<SupportProfileScreen kind="staff" id={ID} />, {
      profile: {
        user_id: '22222222-2222-4222-8222-222222222222',
        display_name: 'P',
        operator_id: null,
        assignments: [{ role: 'PLATFORM_ADMIN', scope_type: 'PLATFORM', scope_id: null }],
      },
    });
    expect(screen.getAllByText('Profil introuvable').length).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
  });

  it('404 : « Profil introuvable »', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<SupportProfileScreen kind="customer" id={ID} />, {
      roles: ['OPERATOR_ADMIN'],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Afficher le profil' }));
    expect(await screen.findByText('Profil introuvable')).toBeInTheDocument();
  });

  it.each(['SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN', 'ORGANIZER_ADMIN', 'PERSONALIZER'] as const)(
    '%s : accès refusé, aucune lecture',
    async (role) => {
      renderWithShell(<SupportProfileScreen kind="staff" id={ID} />, { roles: [role] });
      expect(screen.queryByRole('button', { name: 'Afficher le profil' })).toBeNull();
      await waitFor(() => expect(get).not.toHaveBeenCalled());
    },
  );

  it('type ou identifiant invalide : introuvable, aucune lecture', () => {
    renderWithShell(<SupportProfileScreen kind="staff" id="Thiès" />, {
      roles: ['OPERATOR_ADMIN'],
    });
    expect(screen.getAllByText('Profil introuvable').length).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
  });
});

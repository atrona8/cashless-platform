jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

jest.mock('@/features/sms-account/sms-account-section', () => ({ SmsAccountSection: () => null }));
// Le réglage des comptes SMS a ses propres tests (`sms-policy.test.tsx`).
jest.mock('@/features/platform-identity/sms-policy-card', () => ({ SmsPolicyCard: () => null }));

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { IdentityScreen } from '@/features/platform-identity/identity-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const settings = {
  issuer: 'https://id.example.test/realms/cashless',
  vendor_pin_max_attempts: 5,
  approval_token_max_seconds: 300,
  approval_token_single_use: true,
  device_token_signer: { provider: 'FAKE', key_id: 'cle-demo-1' },
  sms_providers: [
    { name: 'fake-a', fake: true },
    { name: 'reel-b', fake: false },
  ],
  per_operator_sms_account: false,
};

beforeEach(() => jest.clearAllMocks());

describe('Identité et SMS', () => {
  it('rend les champs, le badge faux et la ligne du compte SMS absent', async () => {
    get.mockResolvedValue(settings);
    const r = renderWithShell(<IdentityScreen />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText(settings.issuer)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getPlatformIdentitySettings');
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('300 s')).toBeInTheDocument();
    expect(screen.getByText('cle-demo-1')).toBeInTheDocument();
    expect(screen.getByText('Signature interne')).toBeInTheDocument();
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('fake-a');
    expect(items[0]).toHaveTextContent('interne');
    expect(items[1]).toHaveTextContent('reel-b');
    expect(items[1]).not.toHaveTextContent('interne');
    expect(screen.getByText('Compte SMS par prestataire')).toBeInTheDocument();
    expect(screen.getByText('non autorisé')).toBeInTheDocument();
    expect(r.container.querySelector('input, button, [style]')).toBeNull();
  });

  it('production : aucun fournisseur SMS et identifiant de clé vide', async () => {
    get.mockResolvedValue({
      ...settings,
      device_token_signer: { provider: 'KMS', key_id: '' },
      sms_providers: [],
    });
    renderWithShell(<IdentityScreen />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText('Aucun fournisseur SMS configuré.')).toBeInTheDocument();
    expect(screen.getByText('inconnu')).toBeInTheDocument();
    expect(screen.queryByText('Signature interne')).not.toBeInTheDocument();
  });

  it('un autre rôle : aucun appel, accès refusé', () => {
    renderWithShell(<IdentityScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByText('Identité et SMS')).not.toBeInTheDocument();
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
  });
});

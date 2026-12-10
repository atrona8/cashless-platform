jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

// Sans aucun mock de la section : `IdentityScreen` doit bien rendre le compte SMS (PLT-09).
import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { IdentityScreen } from '@/features/platform-identity/identity-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const OP = '55555555-5555-4555-8555-555555555555';
const settings = {
  issuer: 'https://id.example.test/realms/cashless',
  vendor_pin_max_attempts: 5,
  approval_token_max_seconds: 300,
  approval_token_single_use: true,
  device_token_signer: { provider: 'FAKE', key_id: 'cle-demo-1' },
  sms_providers: [{ name: 'fake-a', fake: true }],
  per_operator_sms_account: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) =>
    op === 'listOperators'
      ? {
          data: [{ operator_id: OP, legal_name: 'Teranga Cashless' }],
          has_more: false,
          next_cursor: null,
        }
      : settings,
  );
});

describe('Identité et SMS : la section du compte SMS est rendue', () => {
  it('la plateforme voit le choix du prestataire du compte SMS sous les réglages', async () => {
    renderWithShell(<IdentityScreen />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText(settings.issuer)).toBeInTheDocument();
    expect(await screen.findByText(/Choisissez un prestataire/)).toBeVisible();
    expect(get).toHaveBeenCalledWith('listOperators', expect.anything());
  });
});

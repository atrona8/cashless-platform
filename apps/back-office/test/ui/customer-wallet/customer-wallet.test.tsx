jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { CustomerWalletScreen } from '@/features/customer-wallet/customer-wallet-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const WALLET = '33333333-3333-4333-8333-333333333333';
const MEDIA = '44444444-4444-4444-8444-444444444444';
const PHONE = '+221771234512';
const overview = (status = 'ACTIVE') => ({
  wallet_id: WALLET,
  status: 'ACTIVE',
  event_id: '55555555-5555-4555-8555-555555555555',
  paid_balance: 1500,
  promo_balance: 200,
  deposit: 500,
  customer_ref: null,
  media: [{ media_id: MEDIA, printed_number: 'B-0042', status }],
});

const found = {
  masked_phone: '+221 •• •• 45 12',
  wallets: [overview()],
};

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  get.mockImplementation(async (op: string) => {
    if (op === 'getWalletOverview') return overview();
    return {};
  });
});

async function search(roles: Parameters<typeof renderWithShell>[1] = { roles: ['SUPERVISOR'] }) {
  const user = userEvent.setup();
  renderWithShell(<CustomerWalletScreen />, roles);
  await user.type(screen.getByLabelText(/Numéro de téléphone/), PHONE);
  await user.click(screen.getByRole('button', { name: 'Rechercher' }));
  return user;
}

describe('SUP-10 portefeuille d’un festivalier', () => {
  it('refuse l’écran à un rôle sans droit de recherche', () => {
    renderWithShell(<CustomerWalletScreen />, { roles: ['CASHIER'] });
    expect(screen.queryByLabelText(/Numéro de téléphone/)).toBeNull();
  });

  it('cherche par numéro, affiche le portefeuille et vide le champ', async () => {
    post.mockResolvedValue(found);
    await search();
    expect(await screen.findByText('B-0042')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('searchCustomerByPhone', {}, { phone: PHONE });
    expect(screen.getByLabelText(/Numéro de téléphone/)).toHaveValue('');
    expect(screen.getByText('+221 •• •• 45 12')).toBeInTheDocument();
  });

  it('un numéro mal formé n’appelle pas le relais', async () => {
    const user = userEvent.setup();
    renderWithShell(<CustomerWalletScreen />, { roles: ['SUPERVISOR'] });
    await user.type(screen.getByLabelText(/Numéro de téléphone/), '0771234512');
    await user.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Numéro invalide');
    expect(post).not.toHaveBeenCalled();
  });

  it('429 : message avec le délai et bouton bloqué', async () => {
    post.mockRejectedValue(
      new ApiFailure({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 30 }),
    );
    await search();
    expect(await screen.findByText('Trop de recherches. Réessayez dans 30 s.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Rechercher' })).toBeDisabled();
  });

  it('déclare le bracelet perdu avec un motif ; recharge le portefeuille', async () => {
    post.mockResolvedValueOnce(found);
    const user = await search();
    await screen.findByText('B-0042');
    await user.click(screen.getByRole('button', { name: 'Déclarer perdu' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Perdu à l’entrée nord');
    post.mockResolvedValueOnce({});
    await user.click(within(dialog).getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post).toHaveBeenLastCalledWith(
      'reportMediaLost',
      expect.objectContaining({ media_id: MEDIA }),
      { reason: 'Perdu à l’entrée nord' },
      { idempotencyKey: expect.any(String) },
    );
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getWalletOverview').length).toBe(2),
    );
  });

  it('actions du superviseur selon le statut du bracelet : actif, suspendu', async () => {
    post.mockResolvedValue(found);
    await search();
    await screen.findByText('B-0042');
    const names = screen.getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(expect.arrayContaining(['Déclarer perdu', 'Mettre en liste noire']));
    expect(names).not.toContain('Marquer récupéré');
  });

  it('bracelet suspendu : liste noire et récupéré, pas perdu', async () => {
    get.mockImplementation(async (op: string) =>
      op === 'getWalletOverview' ? overview('SUSPENDED') : {},
    );
    post.mockResolvedValue(found);
    await search();
    await screen.findByText('B-0042');
    const names = screen.getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(expect.arrayContaining(['Mettre en liste noire', 'Marquer récupéré']));
    expect(names).not.toContain('Déclarer perdu');
  });

  it('bracelet retiré : aucune action, avec la raison', async () => {
    get.mockImplementation(async (op: string) =>
      op === 'getWalletOverview' ? overview('RETIRED') : {},
    );
    post.mockResolvedValue(found);
    await search();
    await screen.findByText('B-0042');
    expect(
      screen.getByText("Aucune action possible pour l'état actuel de ce bracelet."),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Déclarer perdu' })).toBeNull();
  });

  it('409 sur une action : message de l’API, portefeuille relu', async () => {
    post.mockResolvedValueOnce(found);
    get.mockImplementation(async (op: string) =>
      op === 'getWalletOverview' ? overview('SUSPENDED') : {},
    );
    const user = await search();
    await screen.findByText('B-0042');
    await user.click(screen.getByRole('button', { name: 'Marquer récupéré' }));
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Confirmer' }));
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getWalletOverview').length).toBe(2),
    );
    expect(
      await screen.findByText("Cet élément a déjà changé d'état. Rechargez la page."),
    ).toBeVisible();
  });
});

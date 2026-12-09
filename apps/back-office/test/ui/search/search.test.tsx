jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { SearchScreen } from '@/features/search/search-screen';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const WALLET = '33333333-3333-4333-8333-333333333333';
const PHONE = '+221771234512';

const media = {
  media_id: '44444444-4444-4444-8444-444444444444',
  status: 'ACTIVE',
  event_id: '55555555-5555-4555-8555-555555555555',
  wallet_id: WALLET,
  printed_number: 'B-0042',
  paid_balance: 1500,
  promo_balance: 200,
  deposit: 500,
};

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
  navigationSpies.pathname = '/fr/search';
});

describe('recherche de bracelet', () => {
  it('envoie un seul critère à la fois et propose le lien du portefeuille', async () => {
    get.mockResolvedValue({ data: [media] });
    renderWithShell(<SearchScreen />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Critère' }));
    await userEvent.click(await screen.findByRole('option', { name: /imprimé/i }));
    await userEvent.type(screen.getByLabelText('Valeur recherchée'), 'B-0042');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(await screen.findByText('B-0042', { selector: 'dd' })).toBeInTheDocument();
    expect(get.mock.calls.filter((c) => c[0] === 'searchMedia')).toHaveLength(1);
    expect(get).toHaveBeenCalledWith('searchMedia', { printed_code: 'B-0042' });
    const link = screen.getByRole('link', { name: 'Voir le portefeuille' });
    expect(link).toHaveAttribute('href', `/fr/search?tab=wallet&walletId=${WALLET}`);
  });

  it('affiche « aucun bracelet » pour une réponse vide', async () => {
    get.mockResolvedValue({ data: [] });
    renderWithShell(<SearchScreen />);
    await userEvent.type(screen.getByLabelText('Valeur recherchée'), 'AABB');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(await screen.findByText('Aucun bracelet trouvé.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('searchMedia', { nfc_uid: 'AABB' });
  });
});

describe('recherche de portefeuille', () => {
  it('refuse un identifiant mal formé sans appel', async () => {
    navigationSpies.search = 'tab=wallet';
    renderWithShell(<SearchScreen />);
    await userEvent.type(screen.getByLabelText('Identifiant du portefeuille'), 'pas-un-uuid');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(screen.getByRole('alert')).toHaveTextContent('UUID');
    expect(get).not.toHaveBeenCalled();
  });

  it('charge le portefeuille reçu par walletId', async () => {
    navigationSpies.search = `tab=wallet&walletId=${WALLET}`;
    get.mockResolvedValue({
      wallet_id: WALLET,
      status: 'ACTIVE',
      event_id: media.event_id,
      currency: 'XOF',
      paid_balance: 1500,
      promo_balance: 0,
      deposit: 500,
      media: [{ media_id: media.media_id, status: 'ACTIVE', printed_number: 'B-0042' }],
      customer_ref: 'cu_***42',
    });
    renderWithShell(<SearchScreen />);
    expect(await screen.findByText('cu_***42')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getWalletOverview', { wallet_id: WALLET });
    expect(screen.getByText('B-0042')).toBeInTheDocument();
  });
});

describe('recherche par numéro', () => {
  beforeEach(() => {
    navigationSpies.search = 'tab=customer';
  });

  it('place le numéro dans le corps seulement, vide le champ et affiche le numéro masqué', async () => {
    post.mockResolvedValue({ masked_phone: '+221 77 *** 12', wallets: [] });
    const { queryClient } = renderWithShell(<SearchScreen />);
    const field = screen.getByLabelText(/Numéro de téléphone/);
    await userEvent.type(field, PHONE);
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(await screen.findByText('+221 77 *** 12')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('searchCustomerByPhone', {}, { phone: PHONE });
    await waitFor(() => expect(field).toHaveValue(''));
    expect(get).not.toHaveBeenCalled();
    expect(window.location.href).not.toContain('221771234512');
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.queryKey),
      ),
    ).not.toContain('771234512');
    expect(document.body.textContent).not.toContain(PHONE);
    expect(JSON.stringify(navigationSpies.push.mock.calls)).not.toContain('771234512');
  });

  it('refuse un numéro invalide sans appel', async () => {
    renderWithShell(<SearchScreen />);
    await userEvent.type(screen.getByLabelText(/Numéro de téléphone/), '0771234512');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Numéro invalide');
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Numéro de téléphone/)).toHaveValue(''); // OP-N235
  });

  it('429 : affiche le délai et désactive le bouton jusqu à la fin', async () => {
    jest.useFakeTimers();
    try {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      post.mockRejectedValue(
        new ApiFailure({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 2 }),
      );
      renderWithShell(<SearchScreen />);
      await user.type(screen.getByLabelText(/Numéro de téléphone/), PHONE);
      await user.click(screen.getByRole('button', { name: 'Rechercher' }));
      expect(await screen.findByText(/Réessayez dans 2 s/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Rechercher' })).toBeDisabled();
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(screen.getByText(/Réessayez dans 1 s/)).toBeInTheDocument();
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(screen.getByRole('button', { name: 'Rechercher' })).toBeEnabled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('masque l onglet client pour un rôle sans searchCustomerByPhone', () => {
    renderWithShell(<SearchScreen />, { roles: ['CASHIER'] });
    expect(screen.queryByRole('link', { name: 'Client' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Numéro de téléphone/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Valeur recherchée')).toBeInTheDocument();
  });
});

describe('apparence (CSP)', () => {
  it('recherche de bracelet et de téléphone : aucun attribut style', async () => {
    get.mockResolvedValue({ data: [media] });
    const r = renderWithShell(<SearchScreen />);
    await userEvent.type(screen.getByLabelText('Valeur recherchée'), 'B-0042');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    await screen.findByText('B-0042', { selector: 'dd' });
    expect(r.container.querySelector('[style]')).toBeNull();
    expect(r.container.querySelector('svg[style], svg *[style]')).toBeNull();
  });
});

describe('libellé des objets', () => {
  it('événement du bracelet : identifiant abrégé, identifiant complet en title', async () => {
    get.mockResolvedValue({ data: [media] });
    renderWithShell(<SearchScreen />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Critère' }));
    await userEvent.click(await screen.findByRole('option', { name: /imprimé/i }));
    await userEvent.type(screen.getByLabelText('Valeur recherchée'), 'B-0042');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect((await screen.findAllByTitle(media.event_id))[0]).toHaveTextContent('55555555');
  });
});

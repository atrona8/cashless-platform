// WP20 : un nom lisible (lecture déjà permise) à la place d'un identifiant brut, identifiant court en second.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { MediaDetail } from '@/features/media/media-detail';
import { CustomerWalletScreen } from '@/features/customer-wallet/customer-wallet-screen';
import { DevicesScreen } from '@/features/devices/devices-screen';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import { MEDIA_ID, media } from '../media/fixtures';
import userEvent from '@testing-library/user-event';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ACTOR = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const EVENT = 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
});

describe('noms lisibles', () => {
  it('fiche d’un bracelet : l’auteur et le valideur de l’historique sont nommés', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'getMediaAdmin')
        return {
          ...media('BLACKLISTED'),
          status_history: [
            {
              from_status: 'ACTIVE',
              to_status: 'BLACKLISTED',
              reason: 'fraude',
              actor_id: ACTOR,
              approved_by: null,
              at: '2026-12-02T10:00:00Z',
            },
          ],
        };
      if (op === 'listUsers') return page([{ user_id: ACTOR, display_name: 'Awa Diop' }]);
      throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
    });
    renderWithShell(<MediaDetail mediaId={MEDIA_ID} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Awa Diop · aaaaaaaa/)).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/par\s+Awa Diop/);
  });

  it('recherche d’un festivalier : chaque portefeuille porte le nom de son événement et son état', async () => {
    const wallet = {
      wallet_id: '33333333-3333-4333-8333-333333333333',
      status: 'BLOCKED',
      event_id: EVENT,
      currency: 'XOF',
      paid_balance: 1500,
      promo_balance: 0,
      deposit: 0,
      customer_ref: null,
      media: [],
    };
    post.mockResolvedValue({ masked_phone: '+221 •• •• 45 12', wallets: [wallet] });
    get.mockImplementation(async (op: string) => {
      if (op === 'getWalletOverview') return wallet;
      if (op === 'getEvent')
        return { event_id: EVENT, operator_id: DEMO_OPERATOR_ID, name: 'Festival du Lac' };
      return {};
    });
    renderWithShell(<CustomerWalletScreen />, { roles: ['SUPERVISOR'] });
    await userEvent.type(screen.getByLabelText(/Numéro de téléphone/), '+221771234512');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    // Dans la liste (avant d'ouvrir le portefeuille) : nom de l'événement, état, identifiant court.
    expect((await screen.findAllByText(/Festival du Lac · eeeeeeee/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bloqué').length).toBeGreaterThan(0);
    expect(screen.getByText('33333333')).toBeInTheDocument();
  });

  it('liste des terminaux filtrée par événement : le sous-titre nomme l’événement', async () => {
    navigationSpies.search = `eventId=${EVENT}`;
    get.mockImplementation(async (op: string) => {
      if (op === 'getEvent')
        return { event_id: EVENT, operator_id: DEMO_OPERATOR_ID, name: 'Festival du Lac' };
      return page([]);
    });
    renderWithShell(<DevicesScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/Festival du Lac · eeeeeeee/)).toBeInTheDocument();
  });
});

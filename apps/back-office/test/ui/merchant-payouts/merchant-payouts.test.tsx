jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

import { MerchantPayoutsScreen } from '@/features/merchant-payouts/merchant-payouts-screen';

const payout = (n: number, status: string, over: Record<string, unknown> = {}) => ({
  payout_id: `dddddddd-0000-4000-8000-00000000000${n}`,
  event_id: '16f8c5d4-0000-4000-8000-000000000001',
  event_name: `Événement ${n}`,
  amount: 10000 * n,
  currency: 'XOF',
  status,
  method: 'WAVE',
  initiated_at: '2026-12-01T10:00:00Z',
  confirmed_at: status === 'CONFIRMED' ? '2026-12-02T10:00:00Z' : null,
  external_reference: 'REF-SECRET-1',
  ...over,
});

describe('Versements du commerçant (MCH-07)', () => {
  it('liste, état, jamais de coordonnée bancaire ni de référence externe', async () => {
    get.mockResolvedValue(page([payout(1, 'CONFIRMED'), payout(2, 'INITIATED')]));
    const { container } = renderWithShell(<MerchantPayoutsScreen />, { profile });
    expect(await screen.findByText('Événement 1')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listMerchantPayouts',
      expect.objectContaining({ merchant_id: MERCHANT }),
    );
    expect(screen.getByText('Confirmé', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Pas encore confirmé')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/IBAN|REF-SECRET/);
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('le filtre d’état est une liste et ne garde que l’état choisi', async () => {
    get.mockResolvedValue(page([payout(1, 'CONFIRMED'), payout(2, 'FAILED')]));
    renderWithShell(<MerchantPayoutsScreen />, { profile });
    await screen.findByText('Événement 1');
    const select = screen.getByLabelText('État');
    expect(select.tagName).toBe('SELECT');
    await userEvent.selectOptions(select, 'FAILED');
    expect(screen.queryByText('Événement 1')).toBeNull();
    expect(screen.getByText('Événement 2')).toBeInTheDocument();
    await userEvent.selectOptions(select, 'INITIATED');
    expect(screen.getByText(/Aucun versement chargé n'a cet état/)).toBeInTheDocument();
  });

  it('liste vide expliquée', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<MerchantPayoutsScreen />, { profile });
    expect(
      await screen.findByText('Aucun versement pour votre commerçant pour le moment.'),
    ).toBeInTheDocument();
  });

  it('sans commerçant : message, aucune lecture', () => {
    renderWithShell(<MerchantPayoutsScreen />, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.getByText(/Aucun commerçant n'est rattaché/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('suite par curseur', async () => {
    get.mockResolvedValueOnce(page([payout(1, 'CONFIRMED')], true));
    get.mockResolvedValueOnce(page([payout(2, 'FAILED')]));
    renderWithShell(<MerchantPayoutsScreen />, { profile });
    await screen.findByText('Événement 1');
    await userEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(screen.getByText('Événement 2')).toBeInTheDocument());
    expect(get).toHaveBeenLastCalledWith(
      'listMerchantPayouts',
      expect.objectContaining({ cursor: 'c2' }),
    );
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { SaleDetail } from '@/features/sales/sale-detail';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const TX = '00000001-1111-4111-8111-aaaaaaaaaaaa';
const EVENT = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const sale = {
  transaction_id: TX,
  event_id: EVENT,
  occurred_at: '2026-12-04T10:00:00Z',
  amount: 1500,
  currency: 'XOF',
  pos_id: null,
  merchant_id: null,
  vendor_id: null,
  device_id: null,
  source: 'ONLINE',
  channel: 'NFC',
  status: 'VALID',
  lines: [],
};
const payment = {
  transaction_id: TX,
  type: 'PURCHASE',
  status: 'SUCCEEDED',
  amount: 1500,
  currency: 'XOF',
  occurred_at: '2026-12-04T10:00:00Z',
  recorded_at: '2026-12-04T10:00:02Z',
  media_id: 'mmmmmmmm-1111-4111-8111-aaaaaaaaaaaa',
  wallet_id: 'wwwwwwww-1111-4111-8111-aaaaaaaaaaaa',
  balance_after: { spendable: 900, paid: 900, promo: 0 },
  receipt_number: 'R-2026-0042',
  channel: 'NFC',
};
function serve(pay: unknown | Error): void {
  get.mockImplementation(async (op: string) => {
    if (op === 'getSale') return sale;
    if (op === 'getPayment') {
      if (pay instanceof Error) throw pay;
      return pay;
    }
    return {};
  });
}
beforeEach(() => get.mockReset());

describe('détail d’une vente : paiement', () => {
  it('lit getPayment ; ni bracelet ni portefeuille ni solde à l’écran', async () => {
    serve(payment);
    renderWithShell(<SaleDetail transactionId={TX} />);
    expect(await screen.findByText('R-2026-0042')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getPayment', { transaction_id: TX });
    expect(document.body.innerHTML).not.toContain('mmmmmmmm');
    expect(document.body.innerHTML).not.toContain('wwwwwwww');
  });

  it('404 neutre : la fiche de vente reste, sans carte de paiement', async () => {
    serve(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    const { queryClient } = renderWithShell(<SaleDetail transactionId={TX} />);
    await screen.findByText(TX);
    await waitFor(() => expect(queryClient.getQueryState(['payment', TX])?.status).toBe('error'));
    expect(screen.queryByText('Paiement')).toBeNull();
    expect(screen.queryByText('Détail du paiement indisponible.')).toBeNull();
  });

  it('autre erreur : message discret', async () => {
    serve(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<SaleDetail transactionId={TX} />);
    expect(await screen.findByText('Détail du paiement indisponible.')).toBeInTheDocument();
  });

  it('rôle sans getPayment : aucune lecture du paiement', async () => {
    serve(payment);
    renderWithShell(<SaleDetail transactionId={TX} />, { roles: ['CASHIER'] });
    await screen.findByText(/./);
    expect(get.mock.calls.some((c) => c[0] === 'getPayment')).toBe(false);
  });
});

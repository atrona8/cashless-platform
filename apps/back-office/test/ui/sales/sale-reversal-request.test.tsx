// Audit AU-2, UX-051 : demander l'annulation d'une vente au back-office (SPEC 2.0 §3.4, ADR-122).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { SaleDetail } from '@/features/sales/sale-detail';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;
const TX = '00000001-1111-4111-8111-aaaaaaaaaaaa';
const sale = (status: string) => ({
  transaction_id: TX,
  event_id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  occurred_at: '2026-12-04T10:00:00Z',
  amount: 1500,
  currency: 'XOF',
  pos_id: 'pppppppp-1111-4111-8111-aaaaaaaaaaaa',
  merchant_id: null,
  vendor_id: null,
  device_id: null,
  source: 'ONLINE',
  channel: 'NFC',
  status,
  lines: [],
});

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

const open = (status: string, role: 'SUPERVISOR' | 'ORGANIZER_ADMIN' | 'OPERATOR_ADMIN') => {
  mockGet.mockImplementation(async (op: string) =>
    op === 'getSale' ? sale(status) : { name: 'Fest', timezone: 'Africa/Dakar' },
  );
  renderWithShell(<SaleDetail transactionId={TX} />, { roles: [role] });
};
const ASK = { name: 'Demander l’annulation' };

describe('demande d’annulation d’une vente', () => {
  it.each(['SUPERVISOR', 'ORGANIZER_ADMIN'] as const)(
    '%s : motif obligatoire, demande à deux, lien vers la demande',
    async (role) => {
      mockPost.mockResolvedValue({ approval_request_id: 'ap-1' });
      const user = userEvent.setup();
      open('VALID', role);
      await user.click(await screen.findByRole('button', ASK));
      const send = screen.getByRole('button', { name: 'Envoyer la demande' });
      await user.click(send);
      expect(mockPost).not.toHaveBeenCalled();
      await user.selectOptions(screen.getByLabelText('Motif'), 'DUPLICATE');
      await user.type(screen.getByLabelText('Commentaire (facultatif)'), 'Deux fois');
      await user.click(send);
      const link = await screen.findByRole('link', { name: 'Voir la demande' });
      expect(link).toHaveAttribute('href', '/fr/approvals/ap-1');
      expect(mockPost).toHaveBeenCalledWith(
        'reversePayment',
        { transaction_id: TX },
        { reason: 'DUPLICATE', comment: 'Deux fois', occurred_at: expect.any(String) },
        { idempotencyKey: expect.any(String) },
      );
      expect(screen.queryByRole('button', ASK)).toBeNull();
    },
  );

  it.each([
    ['REVERSED', 'SUPERVISOR'],
    ['VALID', 'OPERATOR_ADMIN'],
  ] as const)('vente %s, %s : pas de bouton', async (status, role) => {
    open(status, role);
    await screen.findByText('Vente');
    expect(screen.queryByRole('button', ASK)).toBeNull();
  });
});

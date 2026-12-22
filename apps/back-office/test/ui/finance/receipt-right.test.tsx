// Le bouton de la photo suit le droit `getOtherPaymentReceipt` lui-même, pas le droit de la liste.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});
jest.mock('@/lib/roles', () => {
  const actual = jest.requireActual('@/lib/roles');
  return {
    ...actual,
    canCall: (roles: ReadonlySet<string>, op: string) =>
      op !== 'getOtherPaymentReceipt' && actual.canCall(roles, op),
  };
});

import { screen } from '@testing-library/react';
import { OtherPaymentGaps } from '@/features/finance/other-payment-gaps';
import type { FinanceEvent } from '@/features/finance/use-finance-event';
import { bffGet } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from './support';

it('sans le droit de lire la photo : la liste et la perte, pas de bouton photo', async () => {
  routeGet(bffGet as jest.Mock, {
    listOtherPaymentGaps: page([
      {
        other_payment_id: 'a1111111-1111-4111-8111-111111111111',
        ledger_id: LEDGER_ID,
        tx_id: 'c1111111-1111-4111-8111-111111111111',
        other_method: 'WAVE',
        amount: 25000,
        created_at: '2026-12-12T21:00:00Z',
        cash_session_id: null,
      },
    ]),
  });
  renderWithShell(<OtherPaymentGaps event={EVENT as unknown as FinanceEvent} />, {
    roles: ['ORGANIZER_ADMIN'],
  });
  expect(await screen.findByRole('button', { name: /^Demander une perte/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /photo/ })).toBeNull();
});

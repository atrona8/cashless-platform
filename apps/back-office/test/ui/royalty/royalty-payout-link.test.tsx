// WP16 (ADR-413, `CL101`) : sur un événement dont la plateforme encaisse les fonds, la redevance payée se lie au
// versement confirmé à la plateforme (même événement, même montant).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OperatorRoyaltyScreen } from '@/features/royalty/royalty-screen';
import { renderWithShell, DEMO_OPERATOR_ID } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from '../finance/support';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PAYOUT_ID = '77777777-7777-4777-8777-777777777777';
const PLATFORM_PARTY = '44444444-4444-4444-8444-444444444444';

const line = {
  line_id: 'p',
  operator_id: DEMO_OPERATOR_ID,
  operator_name: 'Prestataire A',
  event_id: EVENT.event_id,
  event_name: EVENT.name,
  currency: 'XOF',
  amount_ttc: 118000,
  amount_ht: 100000,
  amount_tax: 18000,
  status: 'TO_PAY',
  contest_expired: false,
  block_reason: null,
  contest_reason: null,
  contested_at: null,
  contest_deadline: null,
  validation_note: null,
  paid_on: null,
  payment_reference: null,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
};
const payout = (over: object) => ({
  payout_id: PAYOUT_ID,
  ledger_id: LEDGER_ID,
  approval_request_id: 'ar',
  beneficiary_party_id: PLATFORM_PARTY,
  amount: 118000,
  currency: 'XOF',
  method: 'CASH',
  status: 'CONFIRMED',
  initiated_at: '2026-12-05T10:00:00Z',
  initiated_by: 'x',
  approved_by: 'y',
  external_reference: 'VIR-RED',
  ...over,
});

const serve = (rows: object[], model = 'PLATFORM') =>
  routeGet(get, {
    listRoyaltyLines: page([line]),
    getEvent: { ...EVENT, funds_model: model },
    listPayouts: page(rows),
  });

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

async function openAndFill() {
  renderWithShell(<OperatorRoyaltyScreen />, { roles: ['OPERATOR_ADMIN'] });
  await userEvent.click(await screen.findByRole('button', { name: "J'ai payé" }));
  const dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Date du paiement'), '2026-12-07');
  await userEvent.type(within(dialog).getByLabelText('Référence du paiement'), 'VIR-1');
  return dialog;
}
const send = (d: HTMLElement) => within(d).getByRole('button', { name: 'Confirmer' });

test('le versement à lier se choisit parmi ceux de la plateforme, confirmés et du même montant', async () => {
  serve([
    payout({}),
    payout({ payout_id: 'autre-montant', amount: 5 }),
    payout({ payout_id: 'presta', beneficiary_party_id: DEMO_OPERATOR_ID }),
    payout({ payout_id: 'legal', beneficiary_party_id: null }),
  ]);
  post.mockResolvedValue({ ...line, status: 'PAID' });
  const dialog = await openAndFill();
  const select = await within(dialog).findByRole('combobox', { name: 'Versement à la plateforme' });
  expect(within(select).getAllByRole('option')).toHaveLength(2);
  expect(send(dialog)).toBeDisabled();
  await userEvent.selectOptions(select, PAYOUT_ID);
  await userEvent.click(send(dialog));
  expect(post).toHaveBeenCalledWith(
    'confirmRoyaltyPayment',
    { line_id: 'p' },
    { paid_on: '2026-12-07', reference: 'VIR-1', payout_id: PAYOUT_ID },
    { idempotencyKey: expect.any(String) },
  );
  expect(get).toHaveBeenCalledWith(
    'listPayouts',
    expect.objectContaining({ ledger_id: LEDGER_ID, status: 'CONFIRMED' }),
  );
});

test('aucun versement confirmé : envoi impossible, la suite est expliquée', async () => {
  serve([]);
  const dialog = await openAndFill();
  expect(
    await within(dialog).findByText(/Aucun versement à la plateforme confirmé/),
  ).toBeInTheDocument();
  expect(send(dialog)).toBeDisabled();
});

test('versement déjà lié : ROYALTY_PAYOUT_MISMATCH se lit', async () => {
  serve([payout({})]);
  post.mockRejectedValue(new ApiFailure({ status: 409, code: 'ROYALTY_PAYOUT_MISMATCH' }));
  const dialog = await openAndFill();
  await userEvent.selectOptions(await within(dialog).findByRole('combobox'), PAYOUT_ID);
  await userEvent.click(send(dialog));
  expect(await within(dialog).findByText(/pas encore lié/)).toBeInTheDocument();
});

test('lecture de l’événement en échec : rien ne part sans savoir', async () => {
  routeGet(get, {
    listRoyaltyLines: page([line]),
    getEvent: new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }),
  });
  const dialog = await openAndFill();
  await waitFor(() => expect(within(dialog).getByRole('alert')).toBeInTheDocument());
  expect(send(dialog)).toBeDisabled();
});

test('événement ancien : aucun versement demandé ni envoyé', async () => {
  serve([], 'LEGACY');
  post.mockResolvedValue({ ...line, status: 'PAID' });
  const dialog = await openAndFill();
  await waitFor(() => expect(send(dialog)).toBeEnabled());
  expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
  await userEvent.click(send(dialog));
  expect(post.mock.calls[0]![2]).toEqual({ paid_on: '2026-12-07', reference: 'VIR-1' });
  expect(get.mock.calls.some((c) => c[0] === 'listPayouts')).toBe(false);
});

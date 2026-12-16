jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { OperatorPayoutJustifications } from '@/features/payouts/justification-panel';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import { LEDGER_ID, page, routeGet } from '../finance/support';

const mockGet = bffGet as jest.Mock;
const PAYOUT_ID = '77777777-7777-4777-8777-777777777777';
const payout = (over: Record<string, unknown> = {}) => ({
  payout_id: PAYOUT_ID,
  ledger_id: LEDGER_ID,
  approval_request_id: '88888888-8888-4888-8888-888888888888',
  beneficiary_party_id: DEMO_OPERATOR_ID,
  amount: 600000,
  currency: 'XOF',
  method: 'BANK_TRANSFER',
  status: 'CONFIRMED',
  initiated_at: '2026-12-10T09:00:00Z',
  initiated_by: '22222222-2222-4222-8222-222222222221',
  approved_by: '22222222-2222-4222-8222-222222222223',
  ...over,
});
const justification = {
  ledger_id: LEDGER_ID,
  payout_id: PAYOUT_ID,
  // Total volontairement différent de la somme des lignes : rien n'est recalculé.
  total: 600000,
  lines: [
    {
      party_id: '99999999-9999-4999-8999-999999999991',
      party_kind: 'ORGANIZER',
      account_code: 'L-ORG-VERS',
      amount: 250000,
    },
    {
      party_id: DEMO_OPERATOR_ID,
      party_kind: 'OPERATOR',
      account_code: 'L-OPE-VERS',
      amount: 100000,
    },
  ],
};

beforeEach(() => mockGet.mockReset());

test('ligne du versement au prestataire : Justificatif, une ligne par droit, total de la réponse', async () => {
  routeGet(mockGet, {
    listPayouts: page([payout(), payout({ payout_id: 'other', beneficiary_party_id: 'autre-id' })]),
    getOperatorPayoutJustification: justification,
  });
  renderWithShell(<OperatorPayoutJustifications ledgerId={LEDGER_ID} />, {
    roles: ['OPERATOR_ADMIN'],
  });
  // Seul le versement dont le bénéficiaire est le prestataire est proposé.
  const buttons = await screen.findAllByRole('button', { name: 'Justificatif' });
  expect(buttons).toHaveLength(1);
  await userEvent.click(buttons[0]!);
  const panel = await screen.findByRole('dialog');
  expect(mockGet).toHaveBeenCalledWith('getOperatorPayoutJustification', {
    ledger_id: LEDGER_ID,
    payout_id: PAYOUT_ID,
  });
  expect(await within(panel).findByText(/250\s000\sFCFA/)).toBeInTheDocument();
  expect(within(panel).getAllByRole('row')).toHaveLength(3); // en-tête + 2 droits
  expect(within(panel).getByText(/^600\s000\sFCFA$/)).toBeInTheDocument();
  expect(within(panel).getByText(/Total \(somme des lignes\)/)).toBeInTheDocument();
  expect(within(panel).queryByText(/350\s000/)).toBeNull(); // pas de somme locale
});

test('404 : message introuvable, pas de total', async () => {
  routeGet(mockGet, {
    listPayouts: page([payout()]),
    getOperatorPayoutJustification: new ApiFailure({ status: 404, code: 'NOT_FOUND' }),
  });
  renderWithShell(<OperatorPayoutJustifications ledgerId={LEDGER_ID} />, {
    roles: ['OPERATOR_ADMIN'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Justificatif' }));
  const panel = await screen.findByRole('dialog');
  await within(panel).findByText(/introuvable/i);
  expect(within(panel).queryByText(/Total/)).toBeNull();
});

test('erreur : nouvel essai proposé', async () => {
  routeGet(mockGet, {
    listPayouts: page([payout()]),
    getOperatorPayoutJustification: new ApiFailure({ status: 500, code: 'INTERNAL' }),
  });
  renderWithShell(<OperatorPayoutJustifications ledgerId={LEDGER_ID} />, {
    roles: ['OPERATOR_ADMIN'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Justificatif' }));
  expect(await screen.findByRole('button', { name: /Réessayer/ })).toBeInTheDocument();
});

test('aucun versement au prestataire : message vide', async () => {
  routeGet(mockGet, { listPayouts: page([payout({ beneficiary_party_id: 'autre-id' })]) });
  renderWithShell(<OperatorPayoutJustifications ledgerId={LEDGER_ID} />, {
    roles: ['OPERATOR_ADMIN'],
  });
  expect(
    await screen.findByText('Aucun versement au prestataire pour cet événement.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Justificatif' })).toBeNull();
});

test('liste en erreur : bandeau', async () => {
  routeGet(mockGet, { listPayouts: new ApiFailure({ status: 500, code: 'INTERNAL' }) });
  renderWithShell(<OperatorPayoutJustifications ledgerId={LEDGER_ID} />, {
    roles: ['OPERATOR_ADMIN'],
  });
  expect(await screen.findByRole('button', { name: /Réessayer/ })).toBeInTheDocument();
});

test('PLATFORM_ADMIN : bloc absent, aucun appel (A10)', () => {
  renderWithShell(<OperatorPayoutJustifications ledgerId={LEDGER_ID} />, {
    roles: ['PLATFORM_ADMIN'],
  });
  expect(screen.queryByText('Versements au prestataire')).toBeNull();
  expect(mockGet).not.toHaveBeenCalled();
});

test('ORGANIZER_ADMIN : bloc absent, aucun appel', () => {
  renderWithShell(<OperatorPayoutJustifications ledgerId={LEDGER_ID} />, {
    roles: ['ORGANIZER_ADMIN'],
  });
  expect(screen.queryByText('Versements au prestataire')).toBeNull();
  expect(mockGet).not.toHaveBeenCalled();
});

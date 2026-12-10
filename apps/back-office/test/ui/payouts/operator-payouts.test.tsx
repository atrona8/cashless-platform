jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { OperatorPayouts } from '@/features/payouts/operator-payouts';
import { renderWithShell } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from '../finance/support';

const mockGet = bffGet as jest.Mock;

beforeEach(() => {
  mockGet.mockReset();
});

test('prestataire : événements, puis droits et versements du choisi', async () => {
  routeGet(mockGet, {
    listEvents: page([EVENT]),
    listPayoutEntitlements: page([
      {
        party_id: EVENT.organizer_id,
        party_kind: 'ORGANIZER',
        currency: 'XOF',
        net_claim: 500000,
        pending_payouts: 0,
        available: 500000,
      },
    ]),
    listPayouts: page([]),
  });
  renderWithShell(<OperatorPayouts />, { roles: ['OPERATOR_ADMIN'] });
  await userEvent.click(await screen.findByRole('combobox', { name: 'Événement' }));
  await userEvent.click(await screen.findByRole('option', { name: EVENT.name }));
  expect((await screen.findAllByText(/500\s000\sFCFA/)).length).toBeGreaterThan(0);
  expect(mockGet.mock.calls.find((c) => c[0] === 'listPayouts')![1]).toMatchObject({
    ledger_id: LEDGER_ID,
  });
  expect(screen.getByRole('button', { name: 'Demander un lot' })).toBeInTheDocument();
});

test('sans droit : aucun appel', async () => {
  renderWithShell(<OperatorPayouts />, { roles: ['SUPERVISOR'] });
  expect(screen.queryByRole('combobox', { name: 'Événement' })).not.toBeInTheDocument();
  expect(mockGet).not.toHaveBeenCalled();
});

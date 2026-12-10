jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { AnomaliesList } from '@/features/anomalies/anomalies-list';
import { SuspenseTile } from '@/features/suspense-balance/suspense-tile';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EV = '44444444-4444-4444-8444-444444444444';
const balance = (over: Record<string, unknown> = {}) => ({
  event_id: EV,
  ledger_id: '55555555-5555-4555-8555-555555555555',
  currency: 'XOF',
  account_code: 'S-ATTENTE',
  balance: 0,
  is_zero: true,
  as_of: '2026-12-10T10:00:00Z',
  ...over,
});

beforeEach(() => jest.resetAllMocks());

describe('ORG-15 : tuile du compte d attente', () => {
  it('à zéro : le dit, d après is_zero', async () => {
    get.mockResolvedValue(balance());
    renderWithShell(<SuspenseTile eventId={EV} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('À zéro')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getEventSuspenseBalance', { event_id: EV });
  });

  it('non nul : solde rendu tel quel et mention à examiner (is_zero fait foi, pas le solde)', async () => {
    get.mockResolvedValue(balance({ balance: 4200, is_zero: false }));
    renderWithShell(<SuspenseTile eventId={EV} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Différent de zéro/)).toBeInTheDocument();
    expect(screen.getByTestId('suspense-balance')).toHaveTextContent(/4\s?200/);
  });

  it('rôle sans le droit (superviseur) : aucune lecture ni tuile', () => {
    renderWithShell(<SuspenseTile eventId={EV} />, { roles: ['SUPERVISOR'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByTestId('suspense-tile')).not.toBeInTheDocument();
  });

  it('posée sous l en-tête de la liste des anomalies (emplacement extra)', async () => {
    get.mockImplementation(async (op: string) =>
      op === 'getEventSuspenseBalance'
        ? balance()
        : { data: [], has_more: false, next_cursor: null },
    );
    renderWithShell(<AnomaliesList eventId={EV} extra={<SuspenseTile eventId={EV} />} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    expect(await screen.findByTestId('suspense-tile')).toBeInTheDocument();
  });
});

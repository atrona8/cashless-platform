jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import {
  CashTopupCorrectionsScreen,
  nextDay,
  PEOPLE_LIMIT,
} from '@/features/cash-topup-corrections/cash-topup-corrections-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import type { StaffProfile } from '@/lib/api/types';

const get = bffGet as jest.Mock;
const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
const CASHIER = 'cccccccc-0000-4000-8000-000000000001';
const SUPERVISOR = 'dddddddd-0000-4000-8000-000000000001';
const sup: StaffProfile = {
  user_id: SUPERVISOR,
  display_name: 'Superviseur',
  operator_id: DEMO_OPERATOR_ID,
  assignments: [{ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT }],
};
const correction = (over: Record<string, unknown> = {}) => ({
  correction_id: 'aaaaaaaa-0000-4000-8000-000000000001',
  created_at: '2026-12-20T10:00:00Z',
  wrong_transaction_id: 'bbbbbbbb-0000-4000-8000-000000000001',
  reversal_transaction_id: 'bbbbbbbb-0000-4000-8000-000000000002',
  corrected_transaction_id: 'bbbbbbbb-0000-4000-8000-000000000003',
  old_amount: 5000,
  new_amount: 500,
  currency: 'XOF',
  reason: 'AMOUNT_ERROR',
  cashier_id: CASHIER,
  cashier_name: 'Awa Caisse',
  supervisor_id: SUPERVISOR,
  supervisor_name: 'Coumba Sy',
  cash_session_id: 'ffffffff-0000-4000-8000-000000000001',
  ...over,
});
const serve = (rows: unknown[], more = false) =>
  get.mockImplementation(async (op: string) =>
    op === 'getEvent'
      ? { event_id: EVENT, name: 'Festival', timezone: 'Africa/Dakar' }
      : { data: rows, has_more: more, next_cursor: more ? 'suite' : null },
  );
const listCalls = () =>
  get.mock.calls
    .filter(([op]) => op === 'listCashTopupCorrections')
    .map(([, params]) => params as Record<string, unknown>)
    .filter((params) => params.limit !== PEOPLE_LIMIT);
const render = (profile: StaffProfile = sup) =>
  renderWithShell(<CashTopupCorrectionsScreen eventId={EVENT} />, { profile });

beforeEach(() => jest.clearAllMocks());

describe('corrections de recharges en espèces', () => {
  it('montre qui a corrigé, qui a validé, les deux montants et le motif', async () => {
    serve([
      correction(),
      correction({
        correction_id: 'aaaaaaaa-0000-4000-8000-000000000002',
        new_amount: null,
        corrected_transaction_id: null,
        reason: 'CASH_NOT_RECEIVED',
      }),
    ]);
    render();
    expect(await screen.findAllByText('Awa Caisse')).toHaveLength(2);
    expect(screen.getAllByText('Coumba Sy')).toHaveLength(2);
    expect(screen.getByText(/^500\b/)).toBeInTheDocument();
    expect(screen.getByText('Recharge annulée')).toBeInTheDocument();
    expect(screen.getByText('Montant mal saisi')).toBeInTheDocument();
    expect(screen.getByText('Argent non reçu')).toBeInTheDocument();
    expect(listCalls()[0]).toEqual({ event_id: EVENT, limit: 50 });
  });

  it('filtre par caissier, superviseur et jours entiers dans le fuseau de l’événement', async () => {
    const user = userEvent.setup();
    serve([correction()]);
    render();
    await screen.findByText('Awa Caisse');
    await user.click(screen.getByRole('combobox', { name: 'Caissier' }));
    await user.click(await screen.findByRole('option', { name: 'Awa Caisse' }));
    await user.click(screen.getByRole('combobox', { name: 'Superviseur' }));
    await user.click(await screen.findByRole('option', { name: 'Coumba Sy' }));
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText('Au'), { target: { value: '2026-12-21' } });
    await waitFor(() =>
      expect(listCalls().at(-1)).toEqual({
        event_id: EVENT,
        cashier_id: CASHIER,
        supervisor_id: SUPERVISOR,
        from: '2026-12-20T00:00:00.000Z',
        to: '2026-12-22T00:00:00.000Z',
        limit: 50,
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    expect(screen.getByLabelText('Du')).toHaveValue('');
  });

  it('charge la suite avec le curseur', async () => {
    const user = userEvent.setup();
    serve([correction()], true);
    render();
    await screen.findByText('Awa Caisse');
    expect(screen.getByText('Liste des personnes partielle.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Charger la suite' }));
    await waitFor(() => expect(listCalls().at(-1)).toMatchObject({ cursor: 'suite' }));
  });

  it('dit qu’il n’y a rien, puis que rien ne répond aux critères', async () => {
    serve([]);
    render();
    expect(
      await screen.findByText('Aucune recharge n’a été corrigée pour cet événement.'),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-12-20' } });
    expect(await screen.findByText('Aucune correction pour ces critères.')).toBeInTheDocument();
  });

  it('erreur de l’API : message et nouvel essai', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }));
    render();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('refuse un caissier sans appeler la liste', () => {
    serve([]);
    renderWithShell(<CashTopupCorrectionsScreen eventId={EVENT} />, { roles: ['CASHIER'] });
    expect(listCalls()).toHaveLength(0);
    expect(screen.queryByRole('combobox', { name: 'Caissier' })).toBeNull();
  });

  it('le lendemain passe les fins de mois et d’année', () => {
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
    expect(nextDay('2028-02-28')).toBe('2028-02-29');
    expect(nextDay('')).toBe('');
  });
});

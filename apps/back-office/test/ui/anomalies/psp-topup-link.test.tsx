jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { AnomalyDetail } from '@/features/anomalies/anomaly-detail';
import { OPERATION_ROLES as operationRoles } from '@/generated/operation-roles';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const ID = 'c1111111-1111-4111-8111-aaaaaaaaaaaa';
const TOPUP = '0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d';
const anomaly = (kind: string) => ({
  anomaly_id: ID,
  kind,
  status: 'OPEN',
  event_id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  created_at: '2026-12-04T10:00:00Z',
  amount: 2500,
  currency: 'XOF',
  media_id: null,
  device_id: null,
  transaction_id: null,
  classifiable: false,
});
const serve = (kind: string) =>
  get.mockImplementation(async (op: string) =>
    op === 'listAnomalies' ? { data: [anomaly(kind)], has_more: false, next_cursor: null } : {},
  );
beforeEach(() => get.mockReset());

describe('lien d’une anomalie vers la recharge PSP', () => {
  it('ORGANIZER_ADMIN : saisie de l’identifiant puis lien vers topups/psp/[topupId]', async () => {
    serve('PSP_TOPUP_NOT_CREDITED');
    const user = userEvent.setup();
    renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: ['ORGANIZER_ADMIN'] });
    const input = await screen.findByLabelText('Identifiant de la recharge');
    expect(screen.queryByRole('link', { name: 'Ouvrir la recharge PSP' })).toBeNull();
    await user.type(input, 'pas-un-identifiant');
    expect(screen.getByText('Identifiant invalide.')).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, TOPUP);
    expect(screen.getByRole('link', { name: 'Ouvrir la recharge PSP' })).toHaveAttribute(
      'href',
      `/fr/topups/psp/${TOPUP}`,
    );
  });

  it('OPERATOR_ADMIN voit l’anomalie mais pas le lien (getPspTopup ne lui est pas ouvert)', async () => {
    expect(operationRoles.getPspTopup).not.toContain('OPERATOR_ADMIN');
    serve('PSP_TOPUP_NOT_CREDITED');
    renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('Recharge non créditée')).toBeInTheDocument();
    expect(screen.queryByLabelText('Identifiant de la recharge')).toBeNull();
  });

  it('autre type d’anomalie : aucun lien', async () => {
    serve('CASH_DIFF');
    renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Écart de caisse');
    expect(screen.queryByLabelText('Identifiant de la recharge')).toBeNull();
  });
});

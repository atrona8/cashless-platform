// WP20 : seule la personne qui a pris l'appel peut le clore (409 sinon) : pas de formulaire pour une autre.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { StandCallScreen } from '@/features/supervision/stand-call-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import type { StaffProfile } from '@/lib/api/types';

const get = bffGet as jest.Mock;
const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
const CALL = 'cccccccc-0000-4000-8000-000000000001';
const ME = '22222222-2222-4222-8222-222222222222';
const sup: StaffProfile = {
  user_id: ME,
  display_name: 'Superviseur',
  operator_id: DEMO_OPERATOR_ID,
  assignments: [{ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT }],
};
const taken = (taken_by: string, taken_by_name: string) => ({
  call_id: CALL,
  event_id: EVENT,
  device_id: 'dddddddd-0000-4000-8000-000000000001',
  device_serial: 'SN-01',
  pos_id: 'pppppppp-0000-4000-8000-000000000001',
  pos_name: 'Bar Nord',
  reason: 'TERMINAL',
  note: null,
  status: 'TAKEN',
  created_at: new Date(Date.now() - 60000).toISOString(),
  taken_by,
  taken_by_name,
  taken_at: new Date().toISOString(),
  closed_by: null,
  closed_at: null,
  outcome: null,
});

beforeEach(() => jest.clearAllMocks());

describe('SUP-02 clôture d’un appel pris', () => {
  it('pris par une autre personne : pas de formulaire, son nom est dit', async () => {
    get.mockResolvedValue(taken('77777777-7777-4777-8777-777777777777', 'Awa Diop'));
    renderWithShell(<StandCallScreen callId={CALL} />, { profile: sup });
    expect(await screen.findByText(/Appel pris par Awa Diop/)).toBeVisible();
    expect(screen.queryByRole('combobox', { name: "Résultat de l'appel" })).toBeNull();
    expect(screen.queryByRole('button', { name: "Clore l'appel" })).toBeNull();
  });

  it('pris par la personne connectée : le formulaire de clôture est proposé', async () => {
    get.mockResolvedValue(taken(ME, 'Superviseur'));
    renderWithShell(<StandCallScreen callId={CALL} />, { profile: sup });
    expect(
      await screen.findByRole('combobox', { name: "Résultat de l'appel" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Appel pris par/)).toBeNull();
  });
});

// WP20 : la personne qui a compté la caisse ne peut pas la fermer (403 de l'API) : bouton désactivé avec la raison.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { CashSessionPage } from '@/features/finance/cash-session-page';
import { makeProfile, renderWithShell } from '../support/render';
import { EVENT_ID, routeGet } from './support';

const mockGet = bffGet as jest.Mock;
const CS = '66666666-6666-4666-8666-666666666666';
const ME = makeProfile().user_id;
const session = (counted_by: string) => ({
  cash_session_id: CS,
  cash_account_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  device_id: null,
  status: 'OPEN',
  opened_by: '88888888-8888-4888-8888-888888888888',
  opened_at: '2026-12-12T20:00:00Z',
  closed_at: null,
  closed_by: null,
  counted_amount: null,
  expected_amount: null,
  difference: null,
  cash_close_transaction_id: null,
  cash_diff_anomaly_id: null,
  last_count: { counted_amount: 9000, counted_at: '2026-12-13T00:00:00Z', counted_by },
});

beforeEach(() => mockGet.mockReset());

describe('SUP-09 fermeture : qui a compté ne ferme pas', () => {
  it('le dernier comptage est de la personne connectée : bouton désactivé avec la raison', async () => {
    routeGet(mockGet, { getCashSession: session(ME) });
    renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, {
      roles: ['SUPERVISOR'],
    });
    const button = await screen.findByRole('button', { name: 'Fermer la session' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/La personne qui a compté la caisse ne peut pas/);
  });

  it('comptage d’une autre personne : bouton actif, aucune raison', async () => {
    routeGet(mockGet, { getCashSession: session('77777777-7777-4777-8777-777777777777') });
    renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, {
      roles: ['SUPERVISOR'],
    });
    expect(await screen.findByRole('button', { name: 'Fermer la session' })).toBeEnabled();
    expect(screen.queryByText(/La personne qui a compté la caisse/)).toBeNull();
  });
});

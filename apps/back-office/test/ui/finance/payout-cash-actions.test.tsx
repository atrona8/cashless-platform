jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { CashSessionPage } from '@/features/finance/cash-session-page';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';
import { EVENT_ID, routeGet } from './support';

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;
const CS = '66666666-6666-4666-8666-666666666666';

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockReset();
  mockPost.mockReset();
  navigationSpies.search = '';
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

describe('SUP-09 fermeture de caisse', () => {
  const session = (over: Record<string, unknown> = {}) => ({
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
    last_count: {
      counted_amount: 9000,
      counted_at: '2026-12-13T00:00:00Z',
      counted_by: '77777777-7777-4777-8777-777777777777',
    },
    ...over,
  });
  const renderPage = (roles: Array<'SUPERVISOR' | 'ORGANIZER_ADMIN'> = ['SUPERVISOR']) => {
    routeGet(mockGet, { getCashSession: session() });
    return renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, { roles });
  };

  test('fermeture sans saisie : corps vide, écart lu de la réponse (même incohérente)', async () => {
    renderPage();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer la session' }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    mockPost.mockResolvedValue(
      session({
        status: 'CLOSED',
        closed_at: '2026-12-13T01:00:00Z',
        counted_amount: 9000,
        expected_amount: 10000,
        difference: -777, // incohérent à dessein : jamais recalculé (9000 − 10000 = −1000)
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la fermeture' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0]!.slice(0, 3)).toEqual([
      'closeCashSession',
      { cash_session_id: CS },
      undefined,
    ]);
    expect(await screen.findByText(/−777\sFCFA/)).toBeInTheDocument();
    expect(screen.queryByText(/−1\s000\sFCFA/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fermer la session' })).not.toBeInTheDocument();
  });

  test('409 : session non comptée ou déjà fermée', async () => {
    renderPage();
    mockPost.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer la session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la fermeture' }));
    expect(
      await screen.findByText(
        'Session non comptée, déjà fermée, ou opérations ajoutées depuis le comptage. Si elle est encore ouverte, recomptez la caisse puis fermez.',
      ),
    ).toBeInTheDocument();
  });

  test('403 : le superviseur ne doit pas avoir compté', async () => {
    renderPage();
    mockPost.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer la session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la fermeture' }));
    expect(
      await screen.findByText('Le superviseur qui ferme ne doit pas avoir compté.'),
    ).toBeInTheDocument();
  });

  test('rôle sans droit de fermeture : pas de bouton', async () => {
    renderPage(['ORGANIZER_ADMIN']);
    await screen.findByText('Détail de la session');
    expect(screen.queryByRole('button', { name: 'Fermer la session' })).not.toBeInTheDocument();
  });

  test('session ouverte sans comptage : dit que le comptage se fait au terminal', async () => {
    routeGet(mockGet, { getCashSession: session({ last_count: null }) });
    renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, {
      roles: ['SUPERVISOR'],
    });
    expect(await screen.findByText(/Comptez d’abord la caisse au terminal/)).toBeInTheDocument();
  });

  test('session non comptée ou déjà fermée : pas de bouton', async () => {
    routeGet(mockGet, { getCashSession: session({ last_count: null }) });
    renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, {
      roles: ['SUPERVISOR'],
    });
    await screen.findByText('Détail de la session');
    expect(screen.queryByRole('button', { name: 'Fermer la session' })).not.toBeInTheDocument();
  });
});

// Mission RS (ADR-351) : moyens « Autre » d'une session de caisse ; comptage à l'aveugle.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CashSessionPage } from '@/features/finance/cash-session-page';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';
import { EVENT_ID, routeGet } from './support';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const CS = '66666666-6666-4666-8666-666666666666';
const session = (over: Record<string, unknown>) => ({
  cash_session_id: CS,
  cash_account_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  device_id: null,
  status: 'CLOSED',
  opened_by: '88888888-8888-4888-8888-888888888888',
  opened_at: '2026-12-12T20:00:00Z',
  closed_at: '2026-12-13T02:00:00Z',
  closed_by: '77777777-7777-4777-8777-777777777777',
  counted_amount: 9000,
  expected_amount: 9000,
  difference: 0,
  cash_close_transaction_id: null,
  cash_diff_anomaly_id: null,
  last_count: {
    counted_amount: 9000,
    counted_at: '2026-12-13T00:00:00Z',
    counted_by: '99999999-9999-4999-8999-999999999999',
  },
  ...over,
});

const open = (roles: ('SUPERVISOR' | 'CASHIER')[] = ['SUPERVISOR']) =>
  renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, { roles });
const row = (name: string) => screen.getByRole('cell', { name }).closest('tr')!;
const cells = (name: string) =>
  within(row(name))
    .getAllByRole('cell')
    .map((c) => c.textContent);
const amount = (n: number) => expect.stringMatching(new RegExp(`^${n}`));

beforeEach(() => jest.clearAllMocks());

describe('moyens « Autre » d’une session', () => {
  it('fermée : déclaré, attendu et écart par moyen', async () => {
    routeGet(get, {
      getCashSession: session({
        other_lines: [
          { other_method: 'WAVE', amount: 5000, expected_amount: 5000, difference: 0 },
          { other_method: 'ORANGE_MONEY', amount: 700, expected_amount: 900, difference: -200 },
        ],
      }),
    });
    open();
    expect(await screen.findByText('Paiements « Autre » par moyen')).toBeInTheDocument();
    expect(cells('Orange Money')).toEqual([
      'Orange Money',
      amount(700),
      amount(900),
      expect.stringContaining('200'),
    ]);
    expect(cells('Wave')[3]).toMatch(/^0/);
  });

  it('ouverte : ni attendu ni écart, même si la réponse les porte ; aucun « 0 » inventé', async () => {
    routeGet(get, {
      getCashSession: session({
        status: 'OPEN',
        closed_at: null,
        closed_by: null,
        counted_amount: null,
        expected_amount: null,
        difference: null,
        other_lines: [
          { other_method: 'WAVE', amount: 5000, expected_amount: 8123, difference: -3123 },
          { other_method: 'CARD_TPE', amount: 100 },
        ],
      }),
    });
    open(['CASHIER']);
    await screen.findByText('Paiements « Autre » par moyen');
    expect(cells('Wave')).toEqual(['Wave', expect.any(String), '—', '—']);
    expect(cells('Carte sur TPE')).toEqual(['Carte sur TPE', amount(100), '—', '—']);
    expect(document.body.textContent).not.toMatch(/8.?123|3.?123/);
  });

  it('écart absent d’une ligne fermée : « — », jamais 0', async () => {
    routeGet(get, {
      getCashSession: session({
        other_lines: [
          { other_method: 'OTHER', amount: 300, expected_amount: null, difference: null },
        ],
      }),
    });
    open();
    await screen.findByText('Paiements « Autre » par moyen');
    expect(cells('Autre moyen').slice(2)).toEqual(['—', '—']);
  });

  it.each([undefined, null, []])('sans ligne (%j) : pas de bloc', async (other_lines) => {
    routeGet(get, { getCashSession: session({ other_lines }) });
    open();
    await screen.findByText('Détail de la session');
    expect(screen.queryByText('Paiements « Autre » par moyen')).toBeNull();
  });

  it('fermeture refusée 409 OTHER_COUNT_MISSING : message propre, session toujours ouverte', async () => {
    routeGet(get, {
      getCashSession: session({ status: 'OPEN', closed_at: null, closed_by: null }),
    });
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'OTHER_COUNT_MISSING' }));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer la session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la fermeture' }));
    expect(await screen.findByText(/Total déclaré manquant/)).toBeInTheDocument();
    expect(screen.queryByText('Session non comptée ou déjà fermée.')).toBeNull();
    expect(screen.queryByText('Session fermée.')).toBeNull();
  });
});

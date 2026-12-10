jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { BlockedWalletsScreen } from '@/features/blocked-wallets/blocked-wallets-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const WALLET = 'wwwwwwww-0000-4000-8000-000000000001'.replace(/w/g, 'a');
const PENDING = 'bbbbbbbb-0000-4000-8000-000000000002';
const EVENT_A = 'eeeeeeee-0000-4000-8000-00000000000a';
const EVENT_B = 'ffffffff-0000-4000-8000-00000000000b';
const wallet = (over: Record<string, unknown> = {}) => ({
  wallet_id: WALLET,
  event_id: EVENT_A,
  ledger_id: 'llllllll-0000-4000-8000-000000000001'.replace(/l/g, 'c'),
  currency: 'XOF',
  blocked_at: '2026-12-09T10:00:00Z',
  cause: 'CHARGEBACK',
  chargeback_count: 2,
  chargeback_amount: 12000,
  unblockable: true,
  pending_request_id: null,
  ...over,
});
const serve = (rows: unknown[]) =>
  get.mockImplementation(async (op: string) =>
    op === 'listBlockedAppWallets' ? { data: rows, has_more: false, next_cursor: null } : {},
  );

beforeEach(() => jest.clearAllMocks());

describe('OPE-14 : portefeuilles bloqués', () => {
  it('liste avec la cause, le nombre et le montant des contestations, pour le prestataire', async () => {
    serve([wallet()]);
    const { container } = renderWithShell(<BlockedWalletsScreen />, {
      roles: ['OPERATOR_ADMIN'],
    });
    expect(await screen.findByText('Contestation de paiement')).toBeInTheDocument();
    expect(screen.getByText(/2 pour/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listBlockedAppWallets',
      expect.objectContaining({ operator_id: DEMO_OPERATOR_ID }),
    );
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('demande le déblocage avec une clé d’idempotence et renvoie vers la demande', async () => {
    serve([wallet()]);
    post.mockResolvedValue({ approval_request_id: PENDING, status: 'PENDING' });
    renderWithShell(<BlockedWalletsScreen />, { roles: ['OPERATOR_ADMIN'] });
    fireEvent.click(await screen.findByRole('button', { name: 'Demander le déblocage' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Envoyer la demande' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [op, params, , opts] = post.mock.calls[0];
    expect([op, params]).toEqual(['requestWalletUnblock', { wallet_id: WALLET }]);
    expect(opts.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    const link = await screen.findByRole('link', {
      name: 'Suivre la demande dans les approbations',
    });
    expect(link.getAttribute('href')).toBe(`/fr/approvals/${PENDING}`);
  });

  it('sans authentification récente : invite à se réauthentifier', async () => {
    serve([wallet()]);
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    renderWithShell(<BlockedWalletsScreen />, { roles: ['OPERATOR_ADMIN'] });
    fireEvent.click(await screen.findByRole('button', { name: 'Demander le déblocage' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Envoyer la demande' }));
    expect(
      await within(dialog).findByRole('button', { name: 'Se réauthentifier' }),
    ).toBeInTheDocument();
  });

  it('une demande déjà en attente : renvoi vers les approbations, pas de bouton', async () => {
    serve([wallet({ pending_request_id: PENDING })]);
    renderWithShell(<BlockedWalletsScreen />, { roles: ['OPERATOR_ADMIN'] });
    const link = await screen.findByRole('link', { name: 'Voir la demande' });
    expect(link.getAttribute('href')).toBe(`/fr/approvals/${PENDING}`);
    expect(screen.queryByRole('button', { name: 'Demander le déblocage' })).toBeNull();
  });

  it('non débloquable : la raison, pas de bouton', async () => {
    serve([wallet({ unblockable: false, cause: 'CHARGEBACK_AND_OTHER' })]);
    renderWithShell(<BlockedWalletsScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Non débloquable ici/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demander le déblocage' })).toBeNull();
  });

  it('les filtres événement et cause sont des listes de choix', async () => {
    serve([
      wallet(),
      wallet({ wallet_id: 'cccccccc-0000-4000-8000-000000000009', event_id: EVENT_B }),
    ]);
    renderWithShell(<BlockedWalletsScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findAllByText('Contestation de paiement');
    expect(screen.getAllByRole('button', { name: 'Demander le déblocage' })).toHaveLength(2);
    await userEvent.click(screen.getByRole('combobox', { name: 'Événement' }));
    await userEvent.click(screen.getByRole('option', { name: EVENT_B.slice(0, 8) }));
    expect(screen.getAllByRole('button', { name: 'Demander le déblocage' })).toHaveLength(1);
    expect(screen.getByRole('combobox', { name: 'Cause' })).toBeInTheDocument();
  });

  it('un rôle sans droit : écran refusé, aucune lecture', () => {
    renderWithShell(<BlockedWalletsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(get).not.toHaveBeenCalledWith('listBlockedAppWallets', expect.anything());
    expect(screen.queryByRole('button', { name: 'Demander le déblocage' })).toBeNull();
  });
});

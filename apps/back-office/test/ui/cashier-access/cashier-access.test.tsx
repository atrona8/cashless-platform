jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const CASHIER = '88888888-8888-4888-8888-888888888888';
const OTHER = '99999999-9999-4999-8999-999999999999';
const CODE = '48271950';
const user = (id: string, name: string, role: string) => ({
  user_id: id,
  display_name: name,
  status: 'ACTIVE',
  role_assignments: [
    {
      assignment_id: `a-${id}`,
      role,
      scope_type: 'OPERATOR',
      scope_id: OP,
      revoked_at: null,
      managed: true,
    },
  ],
  managed: true,
  can_disable: true,
});

beforeEach(() => {
  jest.resetAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
  get.mockImplementation(async (op: string) =>
    op === 'listUsers'
      ? {
          data: [user(CASHIER, 'Awa Caisse', 'CASHIER'), user(OTHER, 'Moussa Admin', 'SUPERVISOR')],
          has_more: false,
          next_cursor: null,
        }
      : { data: [], has_more: false, next_cursor: null },
  );
});

describe('ORG-12 : code d activation du caissier', () => {
  it('bouton pour le caissier et le superviseur gérés (E9), seulement pour l organisateur', async () => {
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Awa Caisse')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Code d'activation/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Code d'activation : Awa Caisse/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Code d'activation : Moussa Admin/ })).toBeVisible();
  });

  it('rôle sans le droit : aucun bouton', async () => {
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('Awa Caisse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Code d'activation/ })).not.toBeInTheDocument();
  });

  it('affiche le code une fois, puis nulle part : ni DOM, ni stockage, ni cache de requêtes', async () => {
    post.mockResolvedValue({ user_id: CASHIER, code: CODE, expires_at: '2026-12-10T12:00:00Z' });
    const r = renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: /Code d'activation : Awa/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Émettre le code' }));
    expect(await screen.findByTestId('cashier-code')).toHaveTextContent(CODE);
    expect(post).toHaveBeenCalledWith(
      'resendCashierAccess',
      { operator_id: OP, user_id: CASHIER },
      undefined,
      expect.objectContaining({ idempotencyKey: expect.any(String) }),
    );
    expect(screen.queryByText(/bientôt/)).toBeNull();
    // Le code n'est ni dans l'adresse, ni dans un stockage, ni dans le cache des requêtes.
    expect(window.location.href).not.toContain(CODE);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(CODE);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain(CODE);
    expect(
      JSON.stringify(
        r.queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state),
      ),
    ).not.toContain(CODE);
    expect(JSON.stringify(r.queryClient.getMutationCache().getAll())).not.toContain(CODE);

    await userEvent.click(screen.getByRole('button', { name: "J'ai transmis le code" }));
    await waitFor(() => expect(screen.queryByTestId('cashier-code')).not.toBeInTheDocument());
    expect(document.body.textContent).not.toContain(CODE);
    expect(
      JSON.stringify(
        r.queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state),
      ),
    ).not.toContain(CODE);
  });

  it('échec : le code n est pas affiché, le refus est dit', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 429, code: 'RATE_LIMITED' }));
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: /Code d'activation : Awa/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Émettre le code' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('cashier-code')).not.toBeInTheDocument();
  });

  it('réauthentification requise : invite, aucun code', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    jest.spyOn(window, 'open').mockReturnValue(null);
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: /Code d'activation : Awa/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Émettre le code' }));
    expect(await screen.findByRole('button', { name: /réauthentifier/i })).toBeInTheDocument();
    expect(screen.queryByTestId('cashier-code')).not.toBeInTheDocument();
  });
});

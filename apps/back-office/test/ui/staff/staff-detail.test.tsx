// Fiche d'une personne : identité, rôles, journal récent sans before/after ; 404 et 403 = même texte (aucun oracle).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ID = '88888888-8888-4888-8888-888888888888';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const asg = {
  assignment_id: '99999999-9999-4999-8999-999999999999',
  role: 'CASHIER',
  scope_type: 'EVENT',
  scope_id: '44444444-4444-4444-8444-444444444444',
  granted_by: null,
  granted_at: '2026-12-02T08:00:00Z',
  revoked_at: null,
  managed: true,
};
const base = {
  user_id: ID,
  operator_id: OP,
  issuer: 'i',
  subject: 's',
  display_name: 'Awa Ndiaye',
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  managed: true,
  can_disable: true,
  role_assignments: [asg],
};
const detail = {
  ...base,
  recent_audit: [
    {
      action: 'ROLE_GRANTED',
      at: '2026-12-02T08:00:00Z',
      actor_display_name: 'Admin Chef',
      before: { secret: 'AVANT-SECRET' },
      after: { secret: 'APRES-SECRET' },
    },
    { action: 'CASHIER_UNLOCKED', at: '2026-12-03T08:00:00Z', actor_display_name: null },
  ],
};
let getUser: () => Promise<unknown>;
beforeEach(() => {
  jest.clearAllMocks();
  getUser = async () => detail;
  get.mockImplementation(async (op: string) => {
    if (op === 'listUsers') return page([base]);
    if (op === 'getUser') return getUser();
    return page([]);
  });
});
async function openDetail(roles: ('ORGANIZER_ADMIN' | 'OPERATOR_ADMIN')[] = ['ORGANIZER_ADMIN']) {
  renderWithShell(<StaffScreen />, { roles });
  await screen.findByText('Awa Ndiaye');
  await userEvent.click(screen.getByRole('button', { name: /Fiche : Awa/ }));
}

describe('fiche d’une personne', () => {
  it('affiche rôles et journal récent traduit, sans before ni after', async () => {
    await openDetail();
    const region = await screen.findByRole('region', { name: /Fiche de Awa Ndiaye/ });
    expect(get).toHaveBeenCalledWith('getUser', { operator_id: OP, user_id: ID });
    expect(await within(region).findByText(/Rôle attribué/)).toBeInTheDocument();
    expect(within(region).getByText(/Admin Chef/)).toBeInTheDocument();
    expect(within(region).getByText(/Caissier débloqué/)).toBeInTheDocument();
    expect(within(region).getByText(/système/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('AVANT-SECRET');
    expect(document.body.textContent).not.toContain('APRES-SECRET');
  });

  it.each([404, 403])('%i : même texte « Personne introuvable » (aucun oracle)', async (status) => {
    const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
    getUser = async () => {
      throw new ApiFailure({ status, code: status === 404 ? 'NOT_FOUND' : 'FORBIDDEN' });
    };
    await openDetail();
    expect(await screen.findByText('Personne introuvable.')).toBeInTheDocument();
    expect(screen.queryByText(/droit/)).toBeNull();
  });

  it('Désactiver : confirmation, corps vide, clé d’idempotence', async () => {
    post.mockResolvedValue({ ...base, status: 'DISABLED' });
    await openDetail();
    await screen.findByRole('region', { name: /Fiche de Awa Ndiaye/ });
    await userEvent.click(screen.getByRole('button', { name: /^Désactiver : Awa/ }));
    const dialog = await screen.findByRole('dialog');
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Désactiver le compte' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith('disableUser', { operator_id: OP, user_id: ID }, undefined, {
      idempotencyKey: expect.any(String),
    });
  });

  it('403 USER_HAS_OTHER_MANAGERS : message sans lister d’autres rôles', async () => {
    const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
    post.mockRejectedValue(new ApiFailure({ status: 403, code: 'USER_HAS_OTHER_MANAGERS' }));
    await openDetail();
    await screen.findByRole('region', { name: /Fiche de Awa Ndiaye/ });
    await userEvent.click(screen.getByRole('button', { name: /^Désactiver : Awa/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Désactiver le compte' }));
    expect(await within(dialog).findByText(/Vous ne gérez pas tous les rôles/)).toBeVisible();
    expect(dialog.textContent).not.toMatch(/Caissier|Superviseur|Administrateur/);
  });

  it('Débloquer le caissier : unlockCashier avec l’identifiant de la personne, sans corps', async () => {
    post.mockResolvedValue(undefined);
    await openDetail();
    await screen.findByRole('region', { name: /Fiche de Awa Ndiaye/ });
    await userEvent.click(screen.getByRole('button', { name: /^Débloquer le caissier : Awa/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Débloquer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith('unlockCashier', { cashier_id: ID }, undefined, {
      idempotencyKey: expect.any(String),
    });
  });
});

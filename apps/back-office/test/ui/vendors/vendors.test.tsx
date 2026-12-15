jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { VendorsScreen } from '@/features/vendors/vendors-screen';
import { DEMO_OPERATOR_ID, makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const VENDOR = '77777777-7777-4777-8777-777777777777';
const vendor = (over: Record<string, unknown> = {}) => ({
  vendor_id: VENDOR,
  merchant_id: MERCHANT,
  display_name: 'Awa',
  status: 'ACTIVE',
  locked: false,
  ...over,
});
const merchantAdmin = {
  profile: {
    ...makeProfile(['MERCHANT_ADMIN']),
    assignments: [
      {
        role: 'MERCHANT_ADMIN' as const,
        scope_type: 'MERCHANT' as const,
        scope_id: MERCHANT,
      },
    ],
  },
};
type Spy = jest.SpyInstance;
let spies: Spy[] = [];

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.open = jest.fn();
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
    jest.spyOn(console, m).mockImplementation(() => undefined),
  );
  get.mockImplementation(async (op: string) => {
    if (op === 'listVendors') {
      return { data: [vendor({ locked: true })], has_more: false, next_cursor: null };
    }
    if (op === 'listMerchants') {
      return {
        data: [{ merchant_id: MERCHANT, legal_name: 'Chez Awa' }],
        has_more: false,
        next_cursor: null,
      };
    }
    return { data: [], has_more: false };
  });
});
afterEach(() => spies.forEach((s) => s.mockRestore()));

describe('vendeurs (MCH-04)', () => {
  it('commerçant : liste de son périmètre, vendeur bloqué signalé', async () => {
    renderWithShell(<VendorsScreen />, merchantAdmin);
    expect(await screen.findByText('Awa')).toBeInTheDocument();
    expect(screen.getByText(/Bloqué \(5 PIN faux\)/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listVendors',
      expect.objectContaining({ merchant_id: MERCHANT }),
    );
  });

  it('prestataire : choisit un commerçant avant toute lecture des vendeurs', async () => {
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(
      await screen.findByText('Choisissez un commerçant pour voir ses vendeurs.'),
    ).toBeVisible();
    expect(get.mock.calls.some((c) => c[0] === 'listVendors')).toBe(false);
    await user.click(await screen.findByRole('combobox', { name: 'Commerçant' }));
    await user.click(await screen.findByRole('option', { name: /Chez Awa/ }));
    expect(await screen.findByText('Awa')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listVendors',
      expect.objectContaining({ merchant_id: MERCHANT }),
    );
    expect(DEMO_OPERATOR_ID).toBeTruthy();
  });

  it('rôle sans droit : accès refusé, aucune lecture', () => {
    renderWithShell(<VendorsScreen />, { roles: ['CASHIER'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('statut (MCH-05)', () => {
  it('désactivation avec confirmation, corps {status}', async () => {
    post.mockResolvedValue(vendor({ status: 'DISABLED' }));
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await user.click(await screen.findByRole('button', { name: 'Désactiver' }));
    expect(post).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'setVendorStatus',
      { vendor_id: VENDOR },
      { status: 'DISABLED' },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('vendeur désactivé : proposition de réactivation, corps ACTIVE', async () => {
    get.mockImplementation(async () => ({
      data: [vendor({ status: 'DISABLED' })],
      has_more: false,
      next_cursor: null,
    }));
    post.mockResolvedValue(vendor());
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await user.click(await screen.findByRole('button', { name: 'Réactiver' }));
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({ status: 'ACTIVE' });
  });
});

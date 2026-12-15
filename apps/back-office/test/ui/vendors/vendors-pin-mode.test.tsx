jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { VendorsScreen } from '@/features/vendors/vendors-screen';
import { makeProfile, renderWithShell } from '../support/render';

// WP13 (ADR-307, R-28) : l'administrateur ne tape plus de PIN ; le secret rendu l'est une seule fois.
const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const VENDOR = '77777777-7777-4777-8777-777777777777';
const PIN = '482915';
const CODE = '48271950';
const vendor = (over: Record<string, unknown> = {}) => ({
  vendor_id: VENDOR,
  merchant_id: MERCHANT,
  display_name: 'Awa',
  status: 'ACTIVE',
  locked: false,
  state: 'ACTIVE',
  ...over,
});
const admin = (role: 'MERCHANT_ADMIN' | 'ORGANIZER_ADMIN' = 'MERCHANT_ADMIN') => ({
  profile: {
    ...makeProfile([role]),
    assignments: [{ role, scope_type: 'MERCHANT' as const, scope_id: MERCHANT }],
  },
});
let spies: jest.SpyInstance[] = [];
let rows: unknown[] = [];

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  rows = [vendor()];
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
    jest.spyOn(console, m).mockImplementation(() => undefined),
  );
  get.mockImplementation(async (op: string) =>
    op === 'listVendors'
      ? { data: rows, has_more: false, next_cursor: null }
      : { data: [], has_more: false, next_cursor: null },
  );
});
afterEach(() => spies.forEach((s) => s.mockRestore()));

function expectNoTrace(
  secret: string,
  queryClient: import('@tanstack/react-query').QueryClient,
  inDom: boolean,
): void {
  expect(window.location.href).not.toContain(secret);
  expect(JSON.stringify({ ...localStorage })).not.toContain(secret);
  expect(JSON.stringify({ ...sessionStorage })).not.toContain(secret);
  expect(document.cookie).not.toContain(secret);
  expect(document.title).not.toContain(secret);
  for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain(secret);
  const cache = queryClient
    .getQueryCache()
    .getAll()
    .map((q) => q.state);
  expect(JSON.stringify(cache)).not.toContain(secret);
  expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain(secret);
  expect(document.body.textContent?.includes(secret)).toBe(inDom);
}

describe('création : plus aucun champ PIN', () => {
  it('nom seul ; GENERATED : le PIN tiré est affiché une fois puis absent partout', async () => {
    post.mockResolvedValue(vendor({ display_name: 'Moussa', pin: PIN }));
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<VendorsScreen />, admin());
    await user.click(await screen.findByRole('button', { name: 'Ajouter un vendeur' }));
    expect(screen.getAllByRole('textbox')).toHaveLength(1); // le nom seul
    expect(document.querySelector('input[type="password"]')).toBeNull();
    expect(screen.queryByLabelText(/^PIN/)).toBeNull();
    await user.type(screen.getByLabelText('Nom du vendeur'), 'Moussa');
    await user.click(screen.getByRole('button', { name: 'Créer le vendeur' }));
    expect(await screen.findByTestId('vendor-secret')).toHaveTextContent(PIN);
    expect(post).toHaveBeenCalledWith(
      'createVendor',
      { merchant_id: MERCHANT },
      { display_name: 'Moussa' },
      { idempotencyKey: expect.any(String) },
    );
    expectNoTrace(PIN, queryClient, true);
    expect(document.body.textContent?.split(PIN).length).toBe(2);
    await user.keyboard('{Escape}');
    expect(screen.getByTestId('vendor-secret')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: "J'ai transmis l'accès" }));
    expect(await screen.findByText('Vendeur créé.')).toBeInTheDocument();
    expectNoTrace(PIN, queryClient, false);
  });

  it('SELF_CHOSEN : code d activation et date limite, jamais de PIN', async () => {
    post.mockResolvedValue(
      vendor({
        display_name: 'Moussa',
        activation_code: CODE,
        activation_expires_at: '2026-12-20T12:00:00Z',
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<VendorsScreen />, admin());
    await user.click(await screen.findByRole('button', { name: 'Ajouter un vendeur' }));
    await user.type(screen.getByLabelText('Nom du vendeur'), 'Moussa');
    await user.click(screen.getByRole('button', { name: 'Créer le vendeur' }));
    expect(await screen.findByTestId('vendor-secret')).toHaveTextContent(CODE);
    expect(screen.getByText(/Expire le/)).toBeVisible();
    expect(screen.getByText(/Code d'activation \(8 chiffres\)/)).toBeVisible();
    expectNoTrace(CODE, queryClient, true);
    await user.click(screen.getByRole('button', { name: "J'ai transmis l'accès" }));
    await waitFor(() => expect(screen.queryByTestId('vendor-secret')).toBeNull());
    expectNoTrace(CODE, queryClient, false);
  });

  it('nom vide : aucun envoi', async () => {
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, admin());
    await user.click(await screen.findByRole('button', { name: 'Ajouter un vendeur' }));
    await user.click(screen.getByRole('button', { name: 'Créer le vendeur' }));
    expect(await screen.findByText('Entrez un nom de 1 à 80 caractères.')).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('réinitialisation du PIN : sans corps', () => {
  it('setVendorPin sans corps ; le PIN tiré est affiché une fois', async () => {
    post.mockResolvedValue(vendor({ pin: PIN }));
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<VendorsScreen />, admin());
    await user.click(await screen.findByRole('button', { name: 'Nouveau PIN' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Réinitialiser le PIN' }));
    expect(await screen.findByTestId('vendor-secret')).toHaveTextContent(PIN);
    expect(post).toHaveBeenCalledWith('setVendorPin', { vendor_id: VENDOR }, undefined, {
      idempotencyKey: expect.any(String),
    });
    await user.click(screen.getByRole('button', { name: "J'ai transmis l'accès" }));
    expect(await screen.findByText('PIN réinitialisé.')).toBeInTheDocument();
    expectNoTrace(PIN, queryClient, false);
  });

  it('SELF_CHOSEN : code d activation', async () => {
    post.mockResolvedValue(
      vendor({ activation_code: CODE, activation_expires_at: '2026-12-20T12:00:00Z' }),
    );
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, admin());
    await user.click(await screen.findByRole('button', { name: 'Nouveau PIN' }));
    await user.click(screen.getByRole('button', { name: 'Réinitialiser le PIN' }));
    expect(await screen.findByTestId('vendor-secret')).toHaveTextContent(CODE);
  });

  it('409 (clé déjà utilisée) : aucun secret, texte « déjà utilisé »', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, admin());
    await user.click(await screen.findByRole('button', { name: 'Nouveau PIN' }));
    await user.click(screen.getByRole('button', { name: 'Réinitialiser le PIN' }));
    expect(await screen.findByText(/Déjà utilisé/)).toBeVisible();
    expect(screen.queryByTestId('vendor-secret')).toBeNull();
  });
});

describe('état et déblocage', () => {
  it('colonne État ; « Débloquer » seulement pour un vendeur bloqué', async () => {
    rows = [
      vendor({ vendor_id: 'a', display_name: 'Actif', state: 'ACTIVE' }),
      vendor({ vendor_id: 'b', display_name: 'Neuf', state: 'TO_ACTIVATE' }),
      vendor({ vendor_id: VENDOR, display_name: 'Bloque', state: 'LOCKED', locked: true }),
    ];
    renderWithShell(<VendorsScreen />, admin());
    await screen.findByText('Bloque');
    expect(screen.getByText('À activer')).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Débloquer' })).toHaveLength(1);
  });

  it('déblocage : unlockVendor sans corps, sans PIN', async () => {
    rows = [vendor({ state: 'LOCKED', locked: true })];
    post.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, admin());
    await user.click(await screen.findByRole('button', { name: 'Débloquer' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Débloquer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith('unlockVendor', { vendor_id: VENDOR }, undefined, {
      idempotencyKey: expect.any(String),
    });
  });

  it('OPERATOR_ADMIN voit la liste sans droit unlockVendor : aucun bouton Débloquer', async () => {
    rows = [vendor({ state: 'LOCKED', locked: true })];
    get.mockImplementation(async (op: string) =>
      op === 'listVendors'
        ? { data: rows, has_more: false, next_cursor: null }
        : op === 'listMerchants'
          ? {
              data: [{ merchant_id: MERCHANT, legal_name: 'Chez Awa' }],
              has_more: false,
              next_cursor: null,
            }
          : { data: [], has_more: false, next_cursor: null },
    );
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['OPERATOR_ADMIN'] });
    await user.click(await screen.findByRole('combobox', { name: 'Commerçant' }));
    await user.click(await screen.findByRole('option', { name: /Chez Awa/ }));
    expect(await screen.findByText('Awa')).toBeVisible();
    expect(screen.getByText(/Bloqué/, { selector: 'p' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Débloquer' })).toBeNull();
  });

  it('rôle sans droit de déblocage : aucun bouton', async () => {
    rows = [vendor({ state: 'LOCKED', locked: true })];
    renderWithShell(<VendorsScreen />, { roles: ['CASHIER'] });
    expect(screen.queryByRole('button', { name: 'Débloquer' })).toBeNull();
  });
});

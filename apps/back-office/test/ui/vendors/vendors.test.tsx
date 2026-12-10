jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { VendorsScreen } from '@/features/vendors/vendors-screen';
import { DEMO_OPERATOR_ID, makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const VENDOR = '77777777-7777-4777-8777-777777777777';
const PIN = '482915';
const PIN2 = '739104';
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

/** Aucune trace du secret dans l'adresse, les stockages, la console, le cache et le DOM. */
function expectNoTrace(secret: string, queryClient: import('@tanstack/react-query').QueryClient) {
  expect(window.location.href).not.toContain(secret);
  expect(JSON.stringify({ ...localStorage })).not.toContain(secret);
  expect(JSON.stringify({ ...sessionStorage })).not.toContain(secret);
  for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain(secret);
  const cache = queryClient
    .getQueryCache()
    .getAll()
    .map((q) => q.state.data);
  expect(JSON.stringify(cache)).not.toContain(secret);
  expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain(secret);
  expect(document.body.textContent).not.toContain(secret);
}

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

  it('création : corps exact, PIN vidé et absent de partout', async () => {
    post.mockResolvedValue(vendor({ display_name: 'Moussa' }));
    const user = userEvent.setup();
    const { queryClient, container } = renderWithShell(<VendorsScreen />, merchantAdmin);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un vendeur' }));
    const field = screen.getByLabelText('PIN (6 chiffres)');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAttribute('autocomplete', 'new-password');
    expect(field).toHaveAttribute('inputmode', 'numeric');
    expect(field).toHaveAttribute('maxlength', '6');
    await user.type(screen.getByLabelText('Nom du vendeur'), 'Moussa');
    await user.type(field, PIN);
    await user.click(screen.getByRole('button', { name: 'Créer le vendeur' }));
    expect(await screen.findByText('Vendeur créé.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      'createVendor',
      { merchant_id: MERCHANT },
      { display_name: 'Moussa', pin: PIN },
      { idempotencyKey: expect.any(String) },
    );
    expectNoTrace(PIN, queryClient);
    expect(container.querySelector('[style]')).toBeNull();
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

describe('nouveau PIN (secret à saisie unique)', () => {
  async function open(user: ReturnType<typeof userEvent.setup>) {
    const utils = renderWithShell(<VendorsScreen />, merchantAdmin);
    await user.click(await screen.findByRole('button', { name: 'Nouveau PIN' }));
    return utils;
  }

  it('succès : corps exact, champ vidé, message sans le PIN, aucune trace', async () => {
    post.mockResolvedValue(vendor());
    const user = userEvent.setup();
    const { queryClient } = await open(user);
    const field = screen.getByLabelText('PIN (6 chiffres)');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAttribute('autocomplete', 'new-password');
    expect(field).toHaveAttribute('inputmode', 'numeric');
    await user.type(field, PIN);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('PIN mis à jour.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      'setVendorPin',
      { vendor_id: VENDOR },
      { pin: PIN },
      { idempotencyKey: expect.any(String) },
    );
    expect(screen.queryByLabelText('PIN (6 chiffres)')).toBeNull();
    expectNoTrace(PIN, queryClient);
  });

  it('422 : champ vidé, message générique sans écho du PIN, aucune trace', async () => {
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/pin', message: `PIN ${PIN} refusé` }],
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = await open(user);
    await user.type(screen.getByLabelText('PIN (6 chiffres)'), PIN);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Le PIN doit comporter exactement 6 chiffres.')).toBeVisible();
    expect(screen.getByLabelText('PIN (6 chiffres)')).toHaveValue('');
    expectNoTrace(PIN, queryClient);
  });

  it('erreur réseau : champ vidé aussi ; renvoi demande de ressaisir (aucun envoi à vide)', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    const user = userEvent.setup();
    const { queryClient } = await open(user);
    await user.type(screen.getByLabelText('PIN (6 chiffres)'), PIN);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByLabelText('PIN (6 chiffres)')).toHaveValue(''));
    expectNoTrace(PIN, queryClient);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Saisissez de nouveau le PIN/)).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
    // Une nouvelle saisie repart, avec le seul nouveau PIN.
    post.mockResolvedValue(vendor());
    await user.type(screen.getByLabelText('PIN (6 chiffres)'), PIN2);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await screen.findByText('PIN mis à jour.');
    expect(post.mock.calls[1]![2]).toEqual({ pin: PIN2 });
  });

  it('PIN mal formé : aucun envoi ; seuls les chiffres sont admis', async () => {
    const user = userEvent.setup();
    await open(user);
    const field = screen.getByLabelText('PIN (6 chiffres)');
    await user.type(field, '12ab34');
    expect(field).toHaveValue('1234');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Le PIN doit comporter exactement 6 chiffres.')).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });

  it('double clic : un seul envoi', async () => {
    let release!: (v: unknown) => void;
    post.mockReturnValue(new Promise((r) => (release = r)));
    const user = userEvent.setup();
    await open(user);
    await user.type(screen.getByLabelText('PIN (6 chiffres)'), PIN);
    await user.dblClick(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(post).toHaveBeenCalledTimes(1);
    await act(async () => release(vendor()));
    await screen.findByText('PIN mis à jour.');
    expect(post).toHaveBeenCalledTimes(1);
  });
});

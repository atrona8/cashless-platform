jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { VendorsScreen } from '@/features/vendors/vendors-screen';
import { renderWithShell } from '../support/render';

// ORG-24 (WP05, ADR-377) : l'organisateur lit les vendeurs de ses commerçants internes ; l'API juge la borne, l'écran
// n'en recopie aucune règle. États : liste, fiche, vide, chargement, erreur, 404, lecture seule.
const get = bffGet as jest.Mock;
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
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const notFound = () => new ApiFailure({ status: 404, code: 'NOT_FOUND' });
let spies: jest.SpyInstance[] = [];

type Handlers = Partial<Record<string, () => unknown>>;
const serve = (handlers: Handlers = {}): void => {
  get.mockImplementation(async (op: string) => {
    const handler = handlers[op];
    if (handler) return handler();
    if (op === 'listMerchants') return page([{ merchant_id: MERCHANT, legal_name: 'Chez Awa' }]);
    if (op === 'listVendors') return page([vendor()]);
    if (op === 'getVendor') return vendor();
    return page([]);
  });
};
const pickMerchant = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(await screen.findByRole('combobox', { name: 'Commerçant' }));
  await user.click(await screen.findByRole('option', { name: /Chez Awa/ }));
};

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
    jest.spyOn(console, m).mockImplementation(() => undefined),
  );
  serve();
});
afterEach(() => spies.forEach((s) => s.mockRestore()));

describe('vendeurs de l’organisateur (ORG-24)', () => {
  it('liste : choisit un commerçant, lit ses vendeurs ; les actions suivent operation-roles', async () => {
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(
      await screen.findByText(/vendeurs des commerçants internes de votre organisateur/),
    ).toBeVisible();
    expect(get.mock.calls.some((c) => c[0] === 'listVendors')).toBe(false);
    await pickMerchant(user);
    expect(await screen.findByRole('button', { name: /Voir la fiche de Awa/ })).toBeVisible();
    expect(get).toHaveBeenCalledWith(
      'listVendors',
      expect.objectContaining({ merchant_id: MERCHANT }),
    );
    // `operation-roles.ts` donne ces écritures à l'ORGANIZER_ADMIN.
    expect(screen.getByRole('button', { name: 'Nouveau PIN' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Désactiver' })).toBeVisible();
  });

  it('fiche : ouverte depuis la liste (getVendor), aucun PIN ni code', async () => {
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await pickMerchant(user);
    await user.click(await screen.findByRole('button', { name: /Voir la fiche de Awa/ }));
    const card = await screen.findByRole('region', { name: 'Vendeur : Awa' });
    expect(card).toBeVisible();
    expect(get).toHaveBeenCalledWith('getVendor', { vendor_id: VENDOR });
    expect(card.textContent).toMatch(/Actif/);
    expect(card.textContent ?? '').not.toMatch(/PIN|code d'activation|activation_code/i);
    await user.click(screen.getByRole('button', { name: 'Fermer' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: /Vendeur/ })).toBeNull());
  });

  it('fiche : 404 (inconnu, externe, autre organisateur) affiche « Vendeur introuvable. » sans cause', async () => {
    serve({
      getVendor: () => {
        throw notFound();
      },
    });
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await pickMerchant(user);
    await user.click(await screen.findByRole('button', { name: /Voir la fiche de Awa/ }));
    expect(await screen.findByText('Vendeur introuvable.')).toBeVisible();
    expect(screen.queryByText(/externe|autre organisateur/i)).toBeNull();
  });

  it('liste : 404 d’un commerçant hors borne affiche un texte neutre, sans bouton de nouvel essai', async () => {
    serve({
      listVendors: () => {
        throw notFound();
      },
    });
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await pickMerchant(user);
    expect(
      await screen.findByText('Commerçant introuvable : ses vendeurs ne sont pas affichés.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
  });

  it('liste vide, chargement et erreur', async () => {
    const user = userEvent.setup();
    serve({ listVendors: () => page([]) });
    const empty = renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await pickMerchant(user);
    expect(await screen.findByText('Aucun vendeur pour ce commerçant.')).toBeVisible();
    empty.unmount();

    serve({ listVendors: () => new Promise(() => undefined) });
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await pickMerchant(user);
    expect(await screen.findByText('Chargement…')).toBeVisible();
  });

  it('erreur serveur : bandeau d’erreur avec nouvel essai', async () => {
    serve({
      listVendors: () => {
        throw new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' });
      },
    });
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await pickMerchant(user);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeVisible();
  });

  it('lecture seule : un lecteur sans droit d’écriture (prestataire) ne voit aucune action', async () => {
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['OPERATOR_ADMIN'] });
    await pickMerchant(user);
    expect(await screen.findByRole('button', { name: /Voir la fiche de Awa/ })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nouveau PIN' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Désactiver' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ajouter un vendeur' })).toBeNull();
    expect(screen.queryByText(/vendeurs des commerçants internes/)).toBeNull();
  });

  it('rôle sans droit de lecture : accès refusé, aucune lecture', () => {
    renderWithShell(<VendorsScreen />, { roles: ['SUPERVISOR'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('textes en anglais', async () => {
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'], locale: 'en' });
    expect(
      await screen.findByText(/vendors of the internal merchants of your organizer/),
    ).toBeVisible();
    await user.click(await screen.findByRole('combobox', { name: 'Merchant' }));
    await user.click(await screen.findByRole('option', { name: /Chez Awa/ }));
    expect(await screen.findByRole('button', { name: /Open the record of Awa/ })).toBeVisible();
  });
});

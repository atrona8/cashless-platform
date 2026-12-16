// WP17, T081 : MCH-06, modifier un article (`updateCatalogItem`). Le bouton suit `operation-roles.ts`, la délégation
// (`merchant_manages`) et l'état de l'événement ; réauthentification, clé d'idempotence, `409` avec relecture.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});
// Interrupteur : retire `updateCatalogItem` à un profil qui lit le catalogue (le droit vient de l'API).
let denyUpdate = false;
jest.mock('@/lib/roles', () => {
  const actual = jest.requireActual('@/lib/roles');
  return {
    ...actual,
    canCall: (roles: ReadonlySet<string>, op: string) =>
      denyUpdate && op === 'updateCatalogItem' ? false : actual.canCall(roles, op),
  };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { MerchantCatalogScreen } from '@/features/merchant-catalog/merchant-catalog-screen';
import { makeProfile, renderWithShell } from '../support/render';
import { serveCatalog } from './catalog-fixture';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};
const EDIT = { name: 'Modifier Jus' };

beforeEach(() => {
  jest.clearAllMocks();
  get.mockReset();
  denyUpdate = false;
});

describe('MCH-06 : modifier un article', () => {
  it('délégation vraie : le bouton Modifier est proposé', async () => {
    serveCatalog(get, { manages: true });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    expect(await screen.findByRole('button', EDIT)).toBeInTheDocument();
  });

  it('délégation fausse : aucun bouton Modifier', async () => {
    serveCatalog(get, { manages: false });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    expect(screen.queryByRole('button', { name: /Modifier/ })).toBeNull();
  });

  it('opération refusée par les rôles : aucun bouton, même avec la délégation', async () => {
    denyUpdate = true;
    serveCatalog(get, { manages: true });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    expect(screen.queryByRole('button', { name: /Modifier/ })).toBeNull();
  });

  it('événement CLOSED : lecture seule, avec la mention', async () => {
    serveCatalog(get, { manages: true, status: 'CLOSED' });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    expect(screen.queryByRole('button', { name: /Modifier/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ajouter/ })).toBeNull();
    expect(screen.getByText(/événement est clos/)).toBeInTheDocument();
  });

  it('envoie seulement le champ changé, avec une clé d’idempotence, et relit le catalogue', async () => {
    serveCatalog(get, { manages: true });
    post.mockResolvedValue({ item: {}, catalog_version: 4 });
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await user.click(await screen.findByRole('button', EDIT));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/ventes déjà faites gardent leur prix/)).toBeInTheDocument();
    const price = within(dialog).getByLabelText(/Prix unitaire/);
    expect(price).toHaveValue('1500');
    await user.clear(price);
    await user.type(price, '1200');
    const before = get.mock.calls.filter((c) => c[0] === 'getCatalog').length;
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'updateCatalogItem',
      { item_id: 'i1' },
      { unit_price: 1200 },
      { idempotencyKey: expect.any(String) },
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getCatalog').length).toBeGreaterThan(before),
    );
  });

  it('409 : message, saisie conservée, catalogue relu', async () => {
    serveCatalog(get, { manages: true });
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await user.click(await screen.findByRole('button', EDIT));
    const dialog = screen.getByRole('dialog');
    const price = within(dialog).getByLabelText(/Prix unitaire/);
    await user.clear(price);
    await user.type(price, '1200');
    const before = get.mock.calls.filter((c) => c[0] === 'getCatalog').length;
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(dialog).findByText(/La fiche a changé entre-temps/)).toBeInTheDocument();
    expect(price).toHaveValue('1200');
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getCatalog').length).toBeGreaterThan(before),
    );
  });

  it('403 : message de refus, aucun succès affiché', async () => {
    serveCatalog(get, { manages: true });
    post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await user.click(await screen.findByRole('button', EDIT));
    const dialog = screen.getByRole('dialog');
    const price = within(dialog).getByLabelText(/Prix unitaire/);
    await user.clear(price);
    await user.type(price, '1200');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(dialog).findByText(/pas le droit/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('réauthentification demandée : invite affichée, saisie conservée', async () => {
    serveCatalog(get, { manages: true });
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await user.click(await screen.findByRole('button', EDIT));
    const dialog = screen.getByRole('dialog');
    const price = within(dialog).getByLabelText(/Prix unitaire/);
    await user.clear(price);
    await user.type(price, '1300');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(
      await within(dialog).findByRole('button', { name: /Se réauthentifier/ }),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Prix unitaire/)).toHaveValue('1300');
  });

  it('chargement et erreur de lecture : pas de bouton', async () => {
    serveCatalog(get, {
      manages: true,
      catalogError: new ApiFailure({ status: 500, code: 'INTERNAL' }),
    });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Modifier/ })).toBeNull();
  });
});

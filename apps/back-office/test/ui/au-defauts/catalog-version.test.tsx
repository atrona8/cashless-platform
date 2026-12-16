// WP17, T082 : MCH-06, consulter une version passée du catalogue (`getCatalogVersion`), en lecture seule.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});
let denyVersion = false;
jest.mock('@/lib/roles', () => {
  const actual = jest.requireActual('@/lib/roles');
  return {
    ...actual,
    canCall: (roles: ReadonlySet<string>, op: string) =>
      denyVersion && op === 'getCatalogVersion' ? false : actual.canCall(roles, op),
  };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { MerchantCatalogScreen } from '@/features/merchant-catalog/merchant-catalog-screen';
import { makeProfile, renderWithShell } from '../support/render';
import { POS1, serveCatalog } from './catalog-fixture';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};
const v2 = {
  pos_id: POS1,
  version: 2,
  created_at: '2026-12-09T10:00:00Z',
  items: [
    {
      item_id: 'i1',
      category_id: 'c1',
      label_fr: 'Jus ancien',
      label_en: 'Old juice',
      unit_price: 1000,
      vat_rate_bps: 1800,
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  get.mockReset();
  denyVersion = false;
});

describe('MCH-06 : version passée du catalogue', () => {
  it('propose les versions antérieures, lit la version choisie en lecture seule', async () => {
    serveCatalog(get, { manages: true, version: () => v2 });
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    const select = screen.getByLabelText('Version consultée');
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Version actuelle (3)', 'Version 2', 'Version 1']);
    await user.selectOptions(select, '2');
    const region = await screen.findByRole('region', { name: 'Version 2 du catalogue' });
    expect(get).toHaveBeenCalledWith('getCatalogVersion', { pos_id: POS1, version: 2 });
    expect(within(region).getByText('Jus ancien')).toBeInTheDocument();
    expect(within(region).getByText('18 %')).toBeInTheDocument();
    expect(within(region).queryByRole('button')).toBeNull();
    expect(post).not.toHaveBeenCalled();
    // Retour à la version actuelle : la lecture de la version disparaît.
    await user.selectOptions(select, '');
    expect(screen.queryByRole('region', { name: 'Version 2 du catalogue' })).toBeNull();
  });

  it('404 : « version introuvable »', async () => {
    serveCatalog(get, {
      manages: true,
      version: () => {
        throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
      },
    });
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    await user.selectOptions(screen.getByLabelText('Version consultée'), '1');
    expect(await screen.findByText('Version introuvable.')).toBeInTheDocument();
  });

  it('autre erreur : bannière d’erreur avec nouvel essai', async () => {
    serveCatalog(get, {
      manages: true,
      version: () => {
        throw new ApiFailure({ status: 500, code: 'INTERNAL' });
      },
    });
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    await user.selectOptions(screen.getByLabelText('Version consultée'), '1');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Version introuvable.')).toBeNull();
  });

  it('chargement puis version sans article', async () => {
    let release: (v: unknown) => void = () => {};
    const pending = new Promise((r) => {
      release = r;
    });
    serveCatalog(get, { manages: true, version: () => pending });
    const user = userEvent.setup();
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    await user.selectOptions(screen.getByLabelText('Version consultée'), '1');
    expect(await screen.findByText('Chargement…')).toBeInTheDocument();
    release({ ...v2, version: 1, items: [] });
    expect(await screen.findByText('Aucun article dans cette version.')).toBeInTheDocument();
  });

  it('opération non permise par les rôles : aucun sélecteur', async () => {
    denyVersion = true;
    serveCatalog(get, { manages: true });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    expect(screen.queryByLabelText('Version consultée')).toBeNull();
  });

  it('première version : rien à consulter avant elle', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'getCatalog')
        return { pos_id: POS1, version: 1, merchant_manages: false, categories: [], items: [] };
      return { data: [], has_more: false, next_cursor: null };
    });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByLabelText('Version consultée')).toBeNull();
  });
});

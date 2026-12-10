jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};
const page = (data: unknown[], more = false) => ({
  data,
  has_more: more,
  next_cursor: more ? 'c2' : null,
});
beforeEach(() => {
  jest.clearAllMocks();
  get.mockReset();
  sessionStorage.clear();
  navigationSpies.pathname = '/fr/merchant';
  navigationSpies.search = '';
});

import { MerchantCatalogScreen } from '@/features/merchant-catalog/merchant-catalog-screen';

const EV1 = '16f8c5d4-0000-4000-8000-000000000001';
const PART1 = 'bbbbbbbb-0000-4000-8000-000000000001';
const POS1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const event = {
  event_id: EV1,
  participation_id: PART1,
  name: 'Nuits de Gorée',
  status: 'LIVE',
  starts_at: '2026-12-10T10:00:00Z',
  ends_at: '2026-12-12T22:00:00Z',
  timezone: 'Africa/Dakar',
};
const catalog = (manages: boolean) => ({
  pos_id: POS1,
  version: 3,
  merchant_manages: manages,
  categories: [{ category_id: 'c1', label_fr: 'Boissons', label_en: 'Drinks', position: 0 }],
  items: [
    {
      item_id: 'i1',
      category_id: 'c1',
      label_fr: 'Jus',
      label_en: 'Juice',
      unit_price: 1500,
      vat_rate_bps: 1800,
      active: true,
    },
  ],
});
function serve(manages: boolean): void {
  get.mockImplementation(async (op: string) => {
    if (op === 'listMerchantEvents') return page([event]);
    if (op === 'listPointsOfSale') return page([{ pos_id: POS1, name: 'Stand A' }]);
    if (op === 'getCatalog') return catalog(manages);
    if (op === 'getPartyStatement') return { currency: 'XOF', data: [], has_more: false };
    return page([]);
  });
}

describe('Catalogue du commerçant (MCH-06)', () => {
  it('délégation vraie : les écritures sont proposées', async () => {
    serve(true);
    const { container } = renderWithShell(<MerchantCatalogScreen />, { profile });
    expect(await screen.findByText('Jus')).toBeInTheDocument();
    expect(screen.getByText(/vous a délégué la gestion/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter une catégorie' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Ajouter un article à Boissons/ }),
    ).toBeInTheDocument();
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('délégation fausse : lecture seule avec la mention, aucune écriture', async () => {
    serve(false);
    renderWithShell(<MerchantCatalogScreen />, { profile });
    expect(await screen.findByText('Jus')).toBeInTheDocument();
    expect(screen.getByText(/Catalogue géré par l'organisateur/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ajouter/ })).toBeNull();
  });

  it('appelle les lectures de la participation du commerçant', async () => {
    serve(false);
    renderWithShell(<MerchantCatalogScreen />, { profile });
    await screen.findByText('Jus');
    expect(get).toHaveBeenCalledWith(
      'listPointsOfSale',
      expect.objectContaining({ participation_id: PART1 }),
    );
    expect(get).toHaveBeenCalledWith('getCatalog', { pos_id: POS1 });
    // Devise de l'événement : relevé du commerçant, une seule ligne demandée.
    expect(get).toHaveBeenCalledWith('getPartyStatement', {
      operator_id: DEMO_OPERATOR_ID,
      event_id: EV1,
      party_kind: 'MERCHANT',
      party_id: MERCHANT,
      limit: 1,
    });
    const sel = screen.getByLabelText('Point de vente');
    expect(sel.tagName).toBe('SELECT');
    expect(within(sel).getByText('Stand A')).toBeInTheDocument();
  });

  it('listes vides expliquées', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<MerchantCatalogScreen />, { profile });
    expect(
      await screen.findByText('Votre commerçant ne participe encore à aucun événement.'),
    ).toBeInTheDocument();
  });

  it('aucun point de vente', async () => {
    get.mockImplementation(async (op: string) =>
      op === 'listMerchantEvents' ? page([event]) : page([]),
    );
    renderWithShell(<MerchantCatalogScreen />, { profile });
    expect(await screen.findByText('Aucun point de vente pour cet événement.')).toBeInTheDocument();
  });

  it('sans commerçant : message, aucune lecture', () => {
    renderWithShell(<MerchantCatalogScreen />, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.getByText(/Aucun commerçant n'est rattaché/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

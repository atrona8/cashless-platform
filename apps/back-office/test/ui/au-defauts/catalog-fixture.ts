// Données communes des tests WP17 sur le catalogue du commerçant (MCH-06).
export const EV1 = '16f8c5d4-0000-4000-8000-000000000001';
export const PART1 = 'bbbbbbbb-0000-4000-8000-000000000001';
export const POS1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });

export const CATALOG_FIXTURE = {
  pos_id: POS1,
  version: 3,
  merchant_manages: true,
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
};

export interface ServeOptions {
  manages: boolean;
  status?: string;
  vatBps?: number;
  version?: (n: number) => unknown;
  catalogError?: unknown;
}

/** Sert les lectures de l'écran ; `version(n)` répond à `getCatalogVersion` (jette pour une erreur). */
export function serveCatalog(get: jest.Mock, o: ServeOptions): void {
  get.mockImplementation(async (op: string, params?: { version?: number }) => {
    if (op === 'listMerchantEvents') {
      return page([
        {
          event_id: EV1,
          participation_id: PART1,
          name: 'Nuits de Gorée',
          status: o.status ?? 'LIVE',
          starts_at: '2026-12-10T10:00:00Z',
          ends_at: '2026-12-12T22:00:00Z',
          timezone: 'Africa/Dakar',
        },
      ]);
    }
    if (op === 'listPointsOfSale') return page([{ pos_id: POS1, name: 'Stand A' }]);
    if (op === 'getCatalog') {
      if (o.catalogError) throw o.catalogError;
      return {
        ...CATALOG_FIXTURE,
        merchant_manages: o.manages,
        items: CATALOG_FIXTURE.items.map((i) => ({
          ...i,
          vat_rate_bps: o.vatBps ?? i.vat_rate_bps,
        })),
      };
    }
    if (op === 'getPartyStatement') return { currency: 'XOF', data: [], has_more: false };
    if (op === 'getCatalogVersion' && o.version) return o.version(params?.version as number);
    return page([]);
  });
}

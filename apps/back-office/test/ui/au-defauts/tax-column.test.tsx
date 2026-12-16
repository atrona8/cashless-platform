// WP17, T083 : la colonne Taxe affiche « 18 % », jamais le gabarit « {pct} % ».
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { MerchantCatalogScreen } from '@/features/merchant-catalog/merchant-catalog-screen';
import { MERCHANT_MESSAGES } from '@/features/merchants/messages';
import { makeProfile, renderWithShell } from '../support/render';
import { CATALOG_FIXTURE, serveCatalog } from './catalog-fixture';

const get = bffGet as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  get.mockReset();
});

describe('colonne Taxe du catalogue (MCH-06)', () => {
  it.each(['fr', 'en'] as const)('affiche le taux rempli en %s, sans accolade', async (locale) => {
    serveCatalog(get, { manages: false });
    const { container } = renderWithShell(<MerchantCatalogScreen />, { profile, locale });
    await screen.findByText(locale === 'en' ? 'Juice' : 'Jus');
    const cell = screen.getByText(locale === 'en' ? '18%' : '18 %');
    expect(cell).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/[{}]/);
  });

  it('un taux fractionnaire est rendu avec la décimale de la langue', async () => {
    serveCatalog(get, { manages: false, vatBps: 550 });
    renderWithShell(<MerchantCatalogScreen />, { profile });
    expect(await screen.findByText(/^5,5\s%$/)).toBeInTheDocument();
  });

  it.each(['fr', 'en', 'es', 'it', 'pt'] as const)(
    'le message cat.vat de %s porte {pct} (et aucun autre paramètre)',
    (locale) => {
      const text = (MERCHANT_MESSAGES as Record<string, Record<string, string>>)[locale]![
        'cat.vat'
      ]!;
      expect(text).toContain('{pct}');
      expect(text.replace('{pct}', '')).not.toMatch(/[{}]/);
    },
  );

  it('fixture : le taux brut vaut 1800', () => {
    expect(CATALOG_FIXTURE.items[0]!.vat_rate_bps).toBe(1800);
  });
});

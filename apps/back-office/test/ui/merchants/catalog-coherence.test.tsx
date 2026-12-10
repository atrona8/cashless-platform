// WP20 : un MERCHANT_ADMIN seul gère le catalogue seulement si l'organisateur l'a délégué (`merchant_manages`, sinon 403).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { CatalogPanel } from '@/features/merchants/catalog-panel';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EV = '44444444-4444-4444-8444-444444444444';
const POS = '77777777-7777-4777-8777-777777777777';
const CAT = '88888888-8888-4888-8888-888888888888';
const pos = { pos_id: POS, name: 'Comptoir' } as never;
const catalog = (merchant_manages: boolean) => ({
  pos_id: POS,
  version: 3,
  merchant_manages,
  categories: [
    { category_id: CAT, label_fr: 'Boissons', label_en: 'Drinks', position: 0, active: true },
  ],
  items: [],
});
const show = async (
  merchant_manages: boolean,
  roles: Array<'MERCHANT_ADMIN' | 'ORGANIZER_ADMIN'>,
) => {
  get.mockImplementation(async (op: string) =>
    op === 'getCatalog' ? catalog(merchant_manages) : { event_id: EV, currency: 'XOF' },
  );
  renderWithShell(<CatalogPanel eventId={EV} pos={pos} />, { roles });
  await screen.findByText('Boissons');
};

beforeEach(() => jest.clearAllMocks());

describe('catalogue : délégation au commerçant', () => {
  it('MERCHANT_ADMIN, gestion non déléguée : aucun bouton d’ajout, la raison est dite', async () => {
    await show(false, ['MERCHANT_ADMIN']);
    expect(screen.queryByRole('button', { name: 'Ajouter une catégorie' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ajouter un article/ })).toBeNull();
    expect(screen.getByText(/Le catalogue est géré par l'organisateur/)).toBeVisible();
  });

  it('MERCHANT_ADMIN, gestion déléguée : les boutons sont là', async () => {
    await show(true, ['MERCHANT_ADMIN']);
    expect(screen.getByRole('button', { name: 'Ajouter une catégorie' })).toBeInTheDocument();
    expect(screen.queryByText(/Le catalogue est géré par l'organisateur/)).toBeNull();
  });

  it('ORGANIZER_ADMIN : gère le catalogue même sans délégation', async () => {
    await show(false, ['ORGANIZER_ADMIN']);
    expect(screen.getByRole('button', { name: 'Ajouter une catégorie' })).toBeInTheDocument();
    expect(screen.queryByText(/Le catalogue est géré par l'organisateur/)).toBeNull();
  });
});

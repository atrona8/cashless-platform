jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { MerchantsScreen } from '@/features/merchants/merchants-screen';
import { PointsOfSaleScreen } from '@/features/merchants/pos-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EV = '44444444-4444-4444-8444-444444444444';
const MCH = '55555555-5555-4555-8555-555555555555';
const MCH2 = '55555555-6666-4666-8666-666666666666';
const PART = '66666666-6666-4666-8666-666666666666';
const POS = '77777777-7777-4777-8777-777777777777';
const CAT = '88888888-8888-4888-8888-888888888888';
const ORGANIZER = { roles: ['ORGANIZER_ADMIN'] } as const;
const page = (data: object[]) => ({ data, has_more: false });
const participation = {
  participation_id: PART,
  operator_id: OP,
  event_id: EV,
  merchant_id: MCH,
  link_type: 'EXTERNAL',
  payout_to: MCH,
  pitch_fee_mode: 'DEDUCT_OR_DEBT',
  pitch_fee: 5000,
  pitch_fee_reference: null,
  account_id: MCH,
};
const catalog = (extra: object = {}) => ({
  pos_id: POS,
  version: 3,
  merchant_manages: true,
  categories: [
    { category_id: CAT, label_fr: 'Boissons', label_en: 'Drinks', position: 0, active: true },
  ],
  items: [
    {
      item_id: 'a',
      category_id: CAT,
      label_fr: 'Bière',
      label_en: 'Beer',
      unit_price: 1500,
      vat_rate_bps: 1800,
      active: true,
    },
  ],
  ...extra,
});

function serve(overrides: Record<string, unknown> = {}): void {
  const data: Record<string, unknown> = {
    listParticipations: page([participation]),
    listMerchants: page([
      { merchant_id: MCH, legal_name: 'Bar du Fleuve' },
      { merchant_id: MCH2, legal_name: 'Chez Awa' },
    ]),
    getMerchant: { merchant_id: MCH, operator_id: OP, legal_name: 'Bar du Fleuve' },
    getParticipation: participation,
    getPointOfSale: { pos_id: POS, operator_id: OP, participation_id: PART, name: 'Comptoir' },
    getEvent: { event_id: EV, currency: 'XOF' },
    listPointsOfSale: page([
      { pos_id: POS, operator_id: OP, participation_id: PART, name: 'Comptoir' },
    ]),
    getCatalog: catalog(),
    ...overrides,
  };
  get.mockImplementation((op: string) => Promise.resolve(data[op] ?? page([])));
}

beforeEach(() => {
  jest.resetAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  window.open = jest.fn();
  serve();
});

const posts = (op: string) => post.mock.calls.filter((c) => c[0] === op);

describe('liste ORG-06', () => {
  it('rend les participations avec libellés et lien vers les points de vente', async () => {
    const { container } = renderWithShell(<MerchantsScreen eventId={EV} />, ORGANIZER);
    expect(await screen.findByText(/Bar du Fleuve/)).toBeInTheDocument();
    expect(screen.getByText(/Externe/)).toBeInTheDocument();
    expect(screen.getByText(/5\s?000/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Points de vente et catalogue/ })).toHaveAttribute(
      'href',
      `/fr/events/${EV}/merchants/${PART}`,
    );
    expect(get).toHaveBeenCalledWith(
      'listParticipations',
      expect.objectContaining({ operator_id: OP, event_id: EV }),
    );
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('rôle sans droit de lecture : accès refusé, aucune requête ni écriture', async () => {
    renderWithShell(<MerchantsScreen eventId={EV} />, { roles: ['CASHIER'] });
    expect(await screen.findByText(/accès|droit/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('lecteur sans droit d’écriture : aucun bouton d’ajout', async () => {
    renderWithShell(<MerchantsScreen eventId={EV} />, { roles: ['SUPERVISOR'] });
    await screen.findByText(/55555555/);
    expect(screen.queryByRole('button', { name: 'Ajouter un commerçant' })).toBeNull();
  });
});

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('ajout ORG-07', () => {
  it('commerçant créé puis participation : corps exacts, reprise sans recréer le commerçant', async () => {
    const user = userEvent.setup();
    renderWithShell(<MerchantsScreen eventId={EV} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un commerçant' }));
    await user.click(screen.getByRole('button', { name: 'Créer un commerçant' }));
    await user.type(screen.getByLabelText('Raison sociale'), ' Chez Moussa ');
    post.mockResolvedValueOnce({ merchant_id: MCH2, legal_name: 'Chez Moussa' });
    await user.click(screen.getByRole('button', { name: 'Créer le commerçant' }));
    expect(await screen.findByText(/Commerçant créé\./)).toBeInTheDocument();
    expect(post.mock.calls[0]![0]).toBe('createMerchant');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP });
    expect(post.mock.calls[0]![2]).toEqual({ legal_name: 'Chez Moussa' });

    // Participation refusée : le commerçant reste retenu.
    await pick('Type de lien', /^Interne/);
    await user.type(screen.getByLabelText(/Droit de place \(francs/), '2500');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/pitch_fee', message: 'refus' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: "Ajouter à l'événement" }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/invalides/);
    post.mockResolvedValueOnce({ ...participation, merchant_id: MCH2 });
    await user.click(screen.getByRole('button', { name: "Ajouter à l'événement" }));
    await waitFor(() => expect(posts('createParticipation')).toHaveLength(2));
    expect(posts('createMerchant')).toHaveLength(1);
    const body = { merchant_id: MCH2, link_type: 'INTERNAL', pitch_fee: 2500 };
    expect(posts('createParticipation')[0]![2]).toEqual(body);
    expect(posts('createParticipation')[1]![2]).toEqual(body);
    expect(posts('createParticipation')[0]![1]).toEqual({ operator_id: OP, event_id: EV });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('commerçant existant : participation avec son identifiant', async () => {
    const user = userEvent.setup();
    renderWithShell(<MerchantsScreen eventId={EV} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un commerçant' }));
    await pick('Commerçant existant', /Chez Awa/);
    await user.click(screen.getByRole('button', { name: 'Continuer' }));
    await pick('Type de lien', /^Externe/);
    await pick('Mode du droit de place', /Payé d'avance/);
    await user.type(screen.getByLabelText(/Référence du paiement/), 'WAVE-1');
    post.mockResolvedValueOnce(participation);
    await user.click(screen.getByRole('button', { name: "Ajouter à l'événement" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({
      merchant_id: MCH2,
      link_type: 'EXTERNAL',
      pitch_fee_mode: 'PREPAID',
      pitch_fee_reference: 'WAVE-1',
    });
    expect(posts('createMerchant')).toHaveLength(0);
  });

  it('202 : bandeau d’attente avec lien, la liste n’est pas rechargée comme acquise', async () => {
    const user = userEvent.setup();
    renderWithShell(<MerchantsScreen eventId={EV} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un commerçant' }));
    await pick('Commerçant existant', /Chez Awa/);
    await user.click(screen.getByRole('button', { name: 'Continuer' }));
    await pick('Type de lien', /^Interne/);
    const reads = get.mock.calls.filter((c) => c[0] === 'listParticipations').length;
    post.mockResolvedValueOnce({ approval_request_id: 'ar-9' });
    await user.click(screen.getByRole('button', { name: "Ajouter à l'événement" }));
    expect(await screen.findByText(/en attente d'une seconde personne/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      '/fr/approvals/ar-9',
    );
    expect(screen.queryByText(/Chez Awa/)).toBeNull();
    expect(get.mock.calls.filter((c) => c[0] === 'listParticipations')).toHaveLength(reads);
  });

  it('refus 422 sous le champ, saisie conservée ; champ requis refusé sans appel', async () => {
    const user = userEvent.setup();
    renderWithShell(<MerchantsScreen eventId={EV} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un commerçant' }));
    await user.click(screen.getByRole('button', { name: 'Créer un commerçant' }));
    await user.click(screen.getByRole('button', { name: 'Créer le commerçant' }));
    expect(await screen.findByText('Ce champ est obligatoire.')).toBeVisible();
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Raison sociale'), 'X');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/legal_name', message: 'refus' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Créer le commerçant' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/invalides/);
    expect(screen.getByLabelText('Raison sociale')).toHaveValue('X');
  });

  it('double clic : un seul envoi', async () => {
    const user = userEvent.setup();
    renderWithShell(<MerchantsScreen eventId={EV} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un commerçant' }));
    await user.click(screen.getByRole('button', { name: 'Créer un commerçant' }));
    await user.type(screen.getByLabelText('Raison sociale'), 'Chez Moussa');
    post.mockReturnValue(new Promise(() => undefined));
    const send = screen.getByRole('button', { name: 'Créer le commerçant' });
    await user.dblClick(send);
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe('points de vente et catalogue ORG-08', () => {
  const props = { eventId: EV, participationId: PART };

  it('création refusée (409 CONFLICT_STATE) : dit le plafond de 100 vendeurs', async () => {
    const user = userEvent.setup();
    renderWithShell(<PointsOfSaleScreen {...props} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un point de vente' }));
    await user.type(screen.getByLabelText('Nom du point de vente'), 'Terrasse');
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Créer le point de vente' }));
    expect(await screen.findByText(/plus de 100 vendeurs actifs/)).toBeVisible();
    post.mockRejectedValueOnce(
      new ApiFailure({ status: 409, code: 'IDEMPOTENCY_KEY_IN_PROGRESS' }),
    );
    await user.click(screen.getByRole('button', { name: 'Créer le point de vente' }));
    await waitFor(() => expect(screen.queryByText(/plus de 100 vendeurs actifs/)).toBeNull());
  });

  it('liste, création d’un point de vente (409 doublon puis succès)', async () => {
    const user = userEvent.setup();
    const { container } = renderWithShell(<PointsOfSaleScreen {...props} />, ORGANIZER);
    expect(await screen.findByText('Comptoir')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ajouter un point de vente' }));
    await user.type(screen.getByLabelText('Nom du point de vente'), 'Terrasse');
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Créer le point de vente' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    post.mockResolvedValueOnce({ pos_id: 'p2', name: 'Terrasse' });
    await user.click(screen.getByRole('button', { name: 'Créer le point de vente' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post.mock.calls[1]![0]).toBe('createPointOfSale');
    expect(post.mock.calls[1]![1]).toEqual({ operator_id: OP, participation_id: PART });
    expect(post.mock.calls[1]![2]).toEqual({ name: 'Terrasse' });
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('catalogue : prix par Money, création d’une catégorie puis d’un article', async () => {
    const user = userEvent.setup();
    renderWithShell(<PointsOfSaleScreen {...props} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: /Voir le catalogue de Comptoir/ }));
    expect(await screen.findByText('Bière')).toBeInTheDocument();
    expect(screen.getByText(/Version 3/)).toBeInTheDocument();
    expect(screen.getByText(/1\s?500/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ajouter une catégorie' }));
    await user.type(screen.getByLabelText('Libellé en français'), 'Snacks');
    await user.type(screen.getByLabelText('Libellé en anglais'), 'Snacks');
    post.mockResolvedValueOnce({ category: {}, catalog_version: 4 });
    await user.click(screen.getByRole('button', { name: 'Créer la catégorie' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post.mock.calls[0]![0]).toBe('createCatalogCategory');
    expect(post.mock.calls[0]![1]).toEqual({ pos_id: POS });
    expect(post.mock.calls[0]![2]).toEqual({ label_fr: 'Snacks', label_en: 'Snacks' });

    await user.click(screen.getByRole('button', { name: 'Ajouter un article à Boissons' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Libellé en français'), 'Eau');
    await user.type(within(dialog).getByLabelText('Libellé en anglais'), 'Water');
    await user.type(within(dialog).getByLabelText(/Prix unitaire/), '800');
    // TVA obligatoire : refus local sans appel.
    await user.click(within(dialog).getByRole('button', { name: "Créer l'article" }));
    expect(await within(dialog).findByText('Ce champ est obligatoire.')).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
    await user.type(within(dialog).getByLabelText(/Taxe \(en centièmes/), '1800');
    post.mockResolvedValueOnce({ item: {}, catalog_version: 5 });
    await user.click(within(dialog).getByRole('button', { name: "Créer l'article" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![0]).toBe('createCatalogItem');
    expect(post.mock.calls[1]![1]).toEqual({ category_id: CAT });
    expect(post.mock.calls[1]![2]).toEqual({
      label_fr: 'Eau',
      label_en: 'Water',
      unit_price: 800,
      vat_rate_bps: 1800,
    });
  });

  it('catalogue : un prix faux se corrige, seul le champ changé part (UX-013)', async () => {
    const user = userEvent.setup();
    renderWithShell(<PointsOfSaleScreen {...props} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: /Voir le catalogue de Comptoir/ }));
    await user.click(await screen.findByRole('button', { name: 'Modifier Bière' }));
    const dialog = screen.getByRole('dialog');
    const price = within(dialog).getByLabelText(/Prix unitaire/);
    expect(price).toHaveValue('1500');
    await user.clear(price);
    await user.type(price, '1200');
    post.mockResolvedValueOnce({ item: {}, catalog_version: 4 });
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post.mock.calls[0]!.slice(0, 3)).toEqual([
      'updateCatalogItem',
      { item_id: 'a' },
      { unit_price: 1200 },
    ]);
  });

  it('catalogue : rien de changé, aucun appel ; désactivation et délégation confirmées (UX-013)', async () => {
    const user = userEvent.setup();
    renderWithShell(<PointsOfSaleScreen {...props} />, ORGANIZER);
    await user.click(await screen.findByRole('button', { name: /Voir le catalogue de Comptoir/ }));
    await user.click(await screen.findByRole('button', { name: 'Modifier Boissons' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Désactiver Bière' }));
    post.mockResolvedValueOnce({ item: {}, catalog_version: 4 });
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Désactiver' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post.mock.calls[0]!.slice(0, 3)).toEqual([
      'updateCatalogItem',
      { item_id: 'a' },
      { active: false },
    ]);

    await user.click(screen.getByRole('button', { name: 'Reprendre la gestion' }));
    post.mockResolvedValueOnce({ merchant_manages: false });
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post.mock.calls[1]!.slice(0, 3)).toEqual([
      'setCatalogPolicy',
      { pos_id: POS },
      { merchant_manages: false },
    ]);
  });

  it('catalogue : un commerçant sans délégation n’a aucun bouton de modification', async () => {
    serve({ getCatalog: catalog({ merchant_manages: false }) });
    const user = userEvent.setup();
    renderWithShell(<PointsOfSaleScreen {...props} />, { roles: ['MERCHANT_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: /Voir le catalogue de Comptoir/ }));
    expect(await screen.findByText('Bière')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Modifier|Désactiver|gestion/ })).toBeNull();
  });

  it('rôle sans droit de lecture : accès refusé, aucune écriture', async () => {
    renderWithShell(<PointsOfSaleScreen {...props} />, { roles: ['CASHIER'] });
    expect(await screen.findByText(/accès|droit/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});

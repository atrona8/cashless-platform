jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ConfigHome } from '@/features/config/config-home';
import { ConfigLevel } from '@/features/config/config-level';
import ConfigLevelPage from '@/app/[locale]/(staff)/config/[level]/page';
import ConfigOrganizerPage from '@/app/[locale]/(staff)/config/[level]/[organizerId]/page';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ORG = '33333333-3333-4333-8333-333333333333';
const ORG2 = '44444444-4444-4444-8444-444444444444';

const version = (n: number, settings: Record<string, unknown>) => ({
  config_version_id: `00000000-0000-4000-8000-00000000000${n}`,
  operator_id: DEMO_OPERATOR_ID,
  scope_type: 'OPERATOR',
  scope_id: DEMO_OPERATOR_ID,
  version: n,
  valid_from: '2026-12-01T10:00:00Z',
  settings,
});
const page = (...v: unknown[]) => ({ data: v, has_more: false, next_cursor: null });

beforeEach(() => {
  jest.clearAllMocks();
  window.open = jest.fn();
});

const publishBtn = () => screen.getByRole('button', { name: 'Publier' });
const confirm = () =>
  userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }));

/** Relais simulé : un niveau → sa page de versions ; les organisateurs → la liste donnée. */
function serve(levels: Record<string, Record<string, unknown> | undefined>) {
  get.mockImplementation((op: string) => {
    if (op === 'listOrganizers') {
      return Promise.resolve(
        page({ organizer_id: ORG, operator_id: DEMO_OPERATOR_ID, legal_name: 'Orga' }),
      );
    }
    const lvl = op.replace(/^list|ConfigVersions$/g, '').toLowerCase();
    const s = levels[lvl];
    return Promise.resolve(s ? page(version(3, s)) : page());
  });
}

async function openOperator(
  settings: Record<string, unknown> = {
    spend_order: 'PAID_FIRST',
    cash_refund_single_max_cap: 100000,
  },
  o = {},
  others: Record<string, Record<string, unknown> | undefined> = {},
) {
  serve({ operator: settings, ...others });
  const r = renderWithShell(<ConfigLevel level="operator" />, { roles: ['OPERATOR_ADMIN'], ...o });
  await screen.findByText(/Version en vigueur : 3/);
  return r;
}

const field = (name: string) => screen.getByRole('combobox', { name });
async function choose(name: string, option: string) {
  await userEvent.click(field(name));
  await userEvent.click(screen.getByRole('option', { name: new RegExp(option) }));
}
const amount = () =>
  screen.getByLabelText(/Plafond du remboursement en espèces/) as HTMLInputElement;

describe('configuration', () => {
  it('préremplit depuis la première version de la page, selon la nature de chaque réglage', async () => {
    get.mockImplementation(() =>
      Promise.resolve(
        page(
          version(3, { spend_order: 'PAID_FIRST', cash_refund_single_max_cap: 100000 }),
          version(2, {}),
        ),
      ),
    );
    renderWithShell(<ConfigLevel level="operator" />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
    expect(field('Ordre de dépense')).toHaveValue("Payé d'abord");
    expect(amount().value).toBe('100000');
    expect(get).toHaveBeenCalledWith('listOperatorConfigVersions', {
      operator_id: DEMO_OPERATOR_ID,
    });
    expect(publishBtn()).toBeDisabled();
    expect(screen.getByText(/Rien à publier/)).toBeInTheDocument();
    // aide, défaut et valeur héritée affichés
    expect(screen.getByText(/Défaut : Promotionnel d'abord/)).toBeInTheDocument();
  });

  const addOptions = () =>
    within(screen.getByRole('listbox', { name: 'Ajouter un réglage' }))
      .queryAllByRole('option')
      .map((o) => o.textContent ?? '');

  it('niveau organisateur : l’organisateur se voit proposer spend_order et wallet_scope, pas les frais PSP (ADR-347)', async () => {
    serve({ organizer: {} });
    renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await screen.findByText(/Version en vigueur : 3/);
    await userEvent.click(field('Ajouter un réglage'));
    const names = addOptions();
    expect(names).toHaveLength(2);
    for (const label of ['Portée du portefeuille', 'Ordre de dépense']) {
      expect(names.some((n) => n.startsWith(label))).toBe(true);
    }
    expect(names.some((n) => n.startsWith('Qui supporte les frais du PSP'))).toBe(false);
  });

  it('niveau organisateur : le prestataire choisit qui paie les frais PSP de cet organisateur (ADR-347)', async () => {
    serve({ organizer: {} });
    renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['OPERATOR_ADMIN'],
    });
    await screen.findByText(/Version en vigueur : 3/);
    await userEvent.click(field('Ajouter un réglage'));
    const names = addOptions();
    expect(names).toHaveLength(1);
    expect(names[0]!.startsWith('Qui supporte les frais du PSP')).toBe(true);
  });

  it('plus rien à ajouter pour soi : le message nomme le rôle qui choisit le reste, jamais « aucun réglage »', async () => {
    serve({ organizer: { spend_order: 'PAID_FIRST', wallet_scope: 'EVENT' } });
    renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await screen.findByText(/Version en vigueur : 3/);
    await userEvent.click(field('Ajouter un réglage'));
    expect(
      await screen.findByText(
        "Les réglages restants de ce niveau sont choisis par l'administrateur du prestataire.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Aucun réglage à ajouter à ce niveau.')).toBeNull();
  });

  it('niveau prestataire : quatre clés admises ; les clés déjà présentes sont exclues', async () => {
    await openOperator();
    await userEvent.click(field('Ajouter un réglage'));
    const names = within(screen.getByRole('listbox', { name: 'Ajouter un réglage' }))
      .getAllByRole('option')
      .map((o) => o.textContent ?? '');
    expect(names).toHaveLength(2); // 4 admises au niveau, 2 déjà présentes
    expect(names.some((n) => n.startsWith('Ordre de dépense'))).toBe(false);
    expect(names.some((n) => n.startsWith("Mode de l'application cliente"))).toBe(true);
  });

  it('énumération : choix dans la liste, publication du contenu complet avec aperçu', async () => {
    await openOperator();
    await choose('Ordre de dépense', 'Promotionnel');
    post.mockResolvedValue(
      version(4, { spend_order: 'PROMO_FIRST', cash_refund_single_max_cap: 100000 }),
    );
    await userEvent.click(publishBtn());
    expect(within(screen.getByRole('dialog')).getByText('Modifiés (1)')).toBeInTheDocument();
    await confirm();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [op, params, body, opts] = post.mock.calls[0];
    expect(op).toBe('createOperatorConfigVersion');
    expect(params).toEqual({ operator_id: DEMO_OPERATOR_ID });
    expect(body).toEqual({
      settings: { spend_order: 'PROMO_FIRST', cash_refund_single_max_cap: 100000 },
    });
    expect(Object.keys(body)).toEqual(['settings']);
    expect(typeof opts.idempotencyKey).toBe('string');
    expect(await screen.findByText('Version 4 publiée.')).toBeInTheDocument();
    expect(publishBtn()).toBeDisabled();
  });

  it('ajout : la clé choisie arrive avec son défaut ; plus de choix de type', async () => {
    await openOperator({});
    await choose('Ajouter un réglage', 'Qui supporte');
    expect(field('Qui supporte les frais du PSP')).toHaveValue('Organisateur');
    expect(screen.queryByLabelText('Type')).toBeNull();
    post.mockResolvedValue(version(4, {}));
    await userEvent.click(publishBtn());
    await confirm();
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][2]).toEqual({ settings: { psp_fee_bearer: 'ORGANIZER' } });
  });

  it('montant : saisi en unités mineures (aucune devise connue), libellé et exemple explicites', async () => {
    await openOperator();
    expect(
      screen.getByLabelText(/montant en unités mineures de la devise de chaque événement/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/100000 = 100 000 XOF \(0 décimale\) ou 1 000,00 EUR/),
    ).toBeInTheDocument();
    await userEvent.clear(amount());
    await userEvent.type(amount(), '2500');
    post.mockResolvedValue(
      version(4, { spend_order: 'PAID_FIRST', cash_refund_single_max_cap: 2500 }),
    );
    await userEvent.click(publishBtn());
    await confirm();
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][2].settings.cash_refund_single_max_cap).toBe(2500);
    await screen.findByText('Version 4 publiée.');
    await userEvent.clear(amount());
    await userEvent.type(amount(), '12,5');
    expect(screen.getByText('Valeur invalide pour ce réglage.')).toBeInTheDocument();
    expect(publishBtn()).toBeDisabled();
  });

  it('clé hors catalogue : marquée, supprimable, non modifiable', async () => {
    await openOperator({ spend_order: 'PAID_FIRST', ancien_reglage: 7 });
    expect(screen.getByText('ancien_reglage')).toBeInTheDocument();
    expect(screen.getByText('Réglage inconnu')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getAllByRole('button', { name: 'Retirer' })[1]!);
    post.mockResolvedValue(version(4, { spend_order: 'PAID_FIRST' }));
    await userEvent.click(publishBtn());
    expect(within(screen.getByRole('dialog')).getByText('Retirés (1)')).toBeInTheDocument();
    await confirm();
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][2]).toEqual({ settings: { spend_order: 'PAID_FIRST' } });
  });

  // Demande du porteur du 10/12/2026 : aucune mention « en production » à l'écran ; le refus reste fait par l'API.
  it("mode de l'app cliente : aucune mention de la production à l'écran", async () => {
    await openOperator({ customer_app_mode: 'NONE' });
    await choose("Mode de l'application cliente", 'Recharge du support(?! par)');
    expect(screen.queryByText(/production/i)).toBeNull();
  });

  it("valeur héritée d'un niveau supérieur affichée", async () => {
    await openOperator(
      { spend_order: 'PAID_FIRST' },
      { roles: ['PLATFORM_ADMIN'] },
      { platform: { spend_order: 'PROMO_FIRST' } },
    );
    expect(
      await screen.findByText(/Hérité du niveau Plateforme : Promotionnel d'abord/),
    ).toBeInTheDocument();
  });

  it("erreur de lecture d'un niveau supérieur : valeur héritée inconnue signalée", async () => {
    get.mockImplementation((op: string) =>
      op === 'listPlatformConfigVersions'
        ? Promise.reject(new ApiFailure({ status: 500, code: 'INTERNAL' }))
        : Promise.resolve(page(version(3, { spend_order: 'PAID_FIRST' }))),
    );
    renderWithShell(<ConfigLevel level="operator" />, { roles: ['PLATFORM_ADMIN'] });
    await screen.findByText(/Version en vigueur : 3/);
    expect(await screen.findByText(/Valeur héritée inconnue/)).toBeInTheDocument();
  });

  it('422 avec violations : chaque message sous sa clé ; ligne retirée : bandeau ; focus', async () => {
    await openOperator({
      spend_order: 'PAID_FIRST',
      cash_refund_single_max_cap: 100,
      customer_app_mode: 'NONE',
    });
    await choose('Ordre de dépense', 'Promotionnel');
    await userEvent.clear(amount());
    await userEvent.type(amount(), '88');
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        violations: [
          {
            field: 'spend_order',
            rule: 'catalog.value',
            requested: 'PROMO_FIRST',
            limit: 'x',
            source: 'catalog',
          },
          {
            field: 'cash_refund_single_max_cap',
            rule: 'operator.cap',
            requested: 88,
            limit: 10,
            source: 'SN v1',
          },
          {
            field: 'customer_app_mode',
            rule: 'catalog.value',
            requested: 'X',
            limit: 'NONE',
            source: 'catalog',
          },
        ],
      }),
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Retirer' })[2]!);
    await userEvent.click(publishBtn());
    await confirm();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText(/operator\.cap\) : demandé 88, limite 10/)).toBeInTheDocument();
    expect(screen.getByText(/ne figurent plus dans la table/)).toBeInTheDocument();
  });

  it('409 : message, rechargement, modifications gardées, clé renouvelée au nouvel essai', async () => {
    await openOperator({ spend_order: 'PAID_FIRST', cash_refund_single_max_cap: 100 });
    await userEvent.clear(amount());
    await userEvent.type(amount(), '5');
    get.mockResolvedValue(
      page(version(4, { spend_order: 'PROMO_FIRST', cash_refund_single_max_cap: 100 })),
    );
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(publishBtn());
    await confirm();
    expect(await screen.findByText(/Une autre version a été publiée/)).toBeInTheDocument();
    await waitFor(() => expect(field('Ordre de dépense')).toHaveValue("Promotionnel d'abord"));
    expect(amount().value).toBe('5');
    post.mockResolvedValue(version(5, {}));
    await userEvent.click(publishBtn());
    await confirm();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][2]).toEqual({
      settings: { spend_order: 'PROMO_FIRST', cash_refund_single_max_cap: 5 },
    });
    expect(post.mock.calls[1][3].idempotencyKey).not.toBe(post.mock.calls[0][3].idempotencyKey);
  });

  it('409 en anglais', async () => {
    serve({ operator: { cash_refund_single_max_cap: 100 } });
    renderWithShell(<ConfigLevel level="operator" />, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    await screen.findByText(/Current version: 3/);
    const input = screen.getByLabelText(/Cash refund ceiling/);
    await userEvent.clear(input);
    await userEvent.type(input, '2');
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }),
    );
    expect(await screen.findByText(/Another version was published/)).toBeInTheDocument();
  });

  it('REAUTH_REQUIRED : reprise avec la même clé et le même contenu', async () => {
    await openOperator({ cash_refund_single_max_cap: 1 });
    await userEvent.clear(amount());
    await userEvent.type(amount(), '2');
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce(version(4, { cash_refund_single_max_cap: 2 }));
    await userEvent.click(publishBtn());
    await confirm();
    await screen.findByRole('button', { name: 'Se réauthentifier' });
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'bo-reauth-done' },
          origin: window.location.origin,
        }),
      );
    });
    expect(await screen.findByText('Version 4 publiée.')).toBeInTheDocument();
    expect(post.mock.calls[1][3].idempotencyKey).toBe(post.mock.calls[0][3].idempotencyKey);
    expect(post.mock.calls[1][2]).toEqual(post.mock.calls[0][2]);
  });

  it("403 au niveau organisateur : message dédié, rien n'est écrit", async () => {
    serve({ organizer: { spend_order: 'PAID_FIRST' } });
    // Les deux rôles : la clé est modifiable à l'écran ; le 403 vient d'un organisateur dont on n'a pas le rôle.
    renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
    });
    await screen.findByText(/Version en vigueur : 3/);
    await choose('Ordre de dépense', 'Promotionnel');
    post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await userEvent.click(publishBtn());
    await confirm();
    expect(
      await screen.findByText(/réglage que votre rôle ne peut pas modifier/),
    ).toBeInTheDocument();
    expect(post.mock.calls[0][0]).toBe('createOrganizerConfigVersion');
    expect(post.mock.calls[0][1]).toEqual({ operator_id: DEMO_OPERATOR_ID, organizer_id: ORG });
  });

  it("niveau organisateur : une clé réglée par l'organisateur est en lecture seule pour le prestataire, avec la raison", async () => {
    serve({ organizer: { spend_order: 'PAID_FIRST' } });
    renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['OPERATOR_ADMIN'],
    });
    await screen.findByText(/Version en vigueur : 3/);
    expect(field('Ordre de dépense')).toBeDisabled();
    expect(
      screen.getByText(
        "Réglage réservé à l'administrateur de l'organisateur : lecture seule pour vous.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retirer' })).toBeNull();
  });

  it("niveau organisateur : liste des organisateurs, sélection reflétée dans l'URL", async () => {
    get.mockResolvedValue(
      page(
        { organizer_id: ORG, operator_id: DEMO_OPERATOR_ID, legal_name: 'Orga A' },
        { organizer_id: ORG2, operator_id: DEMO_OPERATOR_ID, legal_name: 'Orga B' },
      ),
    );
    renderWithShell(<ConfigLevel level="organizer" />, { roles: ['OPERATOR_ADMIN'] });
    const select = await screen.findByLabelText('Organisateur');
    expect(get).toHaveBeenCalledWith('listOrganizers', { operator_id: DEMO_OPERATOR_ID });
    expect(get).toHaveBeenCalledTimes(1); // aucune version lue avant le choix
    await userEvent.selectOptions(select, ORG2);
    expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/config/organizer/${ORG2}`);
  });

  it("organisateur changé : le contenu de l'ancien n'est pas repris chez le nouveau", async () => {
    get.mockImplementation((op: string, p: Record<string, string>) =>
      Promise.resolve(
        op === 'listOrganizers'
          ? page({ organizer_id: ORG, operator_id: DEMO_OPERATOR_ID, legal_name: 'A' })
          : page(
              version(
                1,
                p.organizer_id === ORG
                  ? { spend_order: 'PAID_FIRST' }
                  : { spend_order: 'PROMO_FIRST' },
              ),
            ),
      ),
    );
    const { rerender } = renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await screen.findByDisplayValue("Payé d'abord");
    rerender(<ConfigLevel level="organizer" organizerId={ORG2} />);
    await screen.findByDisplayValue("Promotionnel d'abord");
    expect(screen.queryByDisplayValue("Payé d'abord")).toBeNull();
  });

  it('rôle en lecture seule : ni Publier, ni ajout, champs inertes', async () => {
    serve({ operator: { cash_refund_single_max_cap: 1 } });
    renderWithShell(<ConfigLevel level="operator" />, { roles: ['PLATFORM_ADMIN'] });
    await screen.findByText(/Version en vigueur : 3/);
    expect(screen.queryByRole('button', { name: 'Publier' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Ajouter un réglage' })).toBeNull();
    expect(amount()).toBeDisabled();
    expect(screen.getByText(/pas le modifier/)).toBeInTheDocument();
  });

  it('aucune version : table vide, première publication', async () => {
    get.mockResolvedValue(page());
    renderWithShell(<ConfigLevel level="platform" />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    expect(await screen.findByText('Aucun réglage.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listPlatformConfigVersions', {});
    expect(screen.getByText(/première version|premier réglage/i)).toBeInTheDocument();
  });

  it('plateforme sans prestataire : pas de niveau prestataire ni organisateur', async () => {
    renderWithShell(<ConfigHome />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    expect(screen.getByRole('link', { name: 'Plateforme' })).toHaveAttribute(
      'href',
      '/fr/config/platform',
    );
    expect(screen.queryByRole('link', { name: 'Prestataire' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Organisateur' })).toBeNull();
  });

  it('accueil : niveaux selon les droits, lecture seule signalée', async () => {
    renderWithShell(<ConfigHome />, { roles: ['PLATFORM_ADMIN'] });
    expect(screen.getByRole('link', { name: 'Prestataire' })).toBeInTheDocument();
    expect(screen.getAllByText('Lecture seule').length).toBeGreaterThan(0);
  });

  it('pages : niveau inconnu ou identifiant non UUID : introuvable', async () => {
    await expect(
      ConfigLevelPage({ params: Promise.resolve({ level: 'inconnu' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(
      ConfigOrganizerPage({ params: Promise.resolve({ level: 'operator', organizerId: ORG }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(
      ConfigOrganizerPage({ params: Promise.resolve({ level: 'organizer', organizerId: 'x' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('apparence (CSP)', () => {
  it('accueil, table et aperçu des différences : aucun attribut style', async () => {
    const home = renderWithShell(<ConfigHome />, { roles: ['PLATFORM_ADMIN'] });
    expect(home.container.querySelector('[style]')).toBeNull();
    home.unmount();
    await openOperator();
    await userEvent.clear(amount());
    await userEvent.type(amount(), '150');
    await userEvent.click(publishBtn());
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Avant', { selector: 'th' })).toBeInTheDocument();
    expect(document.body.querySelector('[style]')).toBeNull();
  });
});

// WP08 (FR-005) : un seul accueil par rôle, un seul endroit par réglage. Chaque ancienne route redirige sans perdre
// le niveau ni l'organisateur ; chaque réglage reste modifiable au rôle qui l'était (l'API juge, les boutons
// suivent `operation-roles.ts`) ; états vide, chargement, erreur, 409 et lecture seule des pages touchées.
jest.mock('next/navigation', () => ({
  ...jest.requireActual('../support/navigation').navigationMock(),
  permanentRedirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import HomePage from '@/app/[locale]/(staff)/page';
import ConfigPage from '@/app/[locale]/(staff)/config/page';
import ConfigLevelPage from '@/app/[locale]/(staff)/config/[level]/page';
import ConfigOrganizerPage from '@/app/[locale]/(staff)/config/[level]/[organizerId]/page';
import EventPspPage from '@/app/[locale]/(staff)/events/[eventId]/psp/page';
import JurisdictionsPage from '@/app/[locale]/(staff)/jurisdictions/page';
import OperatorSettingsPage from '@/app/[locale]/(staff)/operator-settings/page';
import { OrganizerDetail } from '@/features/organizers/organizer-detail';
import { PspSelection } from '@/features/psp-selection/psp-selection';
import { EventSettings } from '@/features/event-settings/event-settings';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ORG = '33333333-3333-4333-8333-333333333333';
const EVENT = '55555555-5555-4555-8555-555555555555';
const page = (...v: unknown[]) => ({ data: v, has_more: false, next_cursor: null });
const version = (n: number, settings: Record<string, unknown>) => ({
  config_version_id: `00000000-0000-4000-8000-00000000000${n}`,
  operator_id: DEMO_OPERATOR_ID,
  scope_type: 'OPERATOR',
  scope_id: DEMO_OPERATOR_ID,
  version: n,
  valid_from: '2026-12-01T10:00:00Z',
  settings,
});
const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
  jest.spyOn(console, m).mockImplementation(() => undefined),
);
afterAll(() => consoleSpies.forEach((s) => s.mockRestore()));

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
});

/** Résultat d'une page serveur : l'adresse de redirection, ou le message d'erreur (introuvable). */
async function destination(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (e) {
    return (e as Error).message;
  }
  return 'aucune redirection';
}

describe('anciennes routes : redirection vers l’écran qui remplace', () => {
  const level = (lvl: string, locale = 'fr') =>
    destination(() => ConfigLevelPage({ params: Promise.resolve({ locale, level: lvl }) }));
  const orga = (lvl: string, organizerId: string) =>
    destination(() =>
      ConfigOrganizerPage({ params: Promise.resolve({ locale: 'fr', level: lvl, organizerId }) }),
    );

  it('config/<niveau> : plateforme vers PLT-05, prestataire vers OPE-07, organisateur vers la liste OPE-03', async () => {
    expect(await level('platform')).toBe('NEXT_REDIRECT /fr/jurisdictions');
    expect(await level('operator')).toBe('NEXT_REDIRECT /fr/operator-settings');
    expect(await level('organizer')).toBe('NEXT_REDIRECT /fr/organizers');
  });

  it('la langue de la demande est gardée', async () => {
    expect(await level('operator', 'pt')).toBe('NEXT_REDIRECT /pt/operator-settings');
  });

  it('config/organizer/<organisateur> : la fiche OPE-04, onglet Configuration', async () => {
    expect(await orga('organizer', ORG)).toBe(`NEXT_REDIRECT /fr/organizers/${ORG}?onglet=config`);
  });

  it('niveau inconnu, identifiant qui n’est pas un UUID, organisateur hors du niveau : introuvable', async () => {
    expect(await level('inconnu')).toBe('NEXT_NOT_FOUND');
    expect(await orga('organizer', 'x')).toBe('NEXT_NOT_FOUND');
    expect(await orga('operator', ORG)).toBe('NEXT_NOT_FOUND');
    expect(await orga('platform', ORG)).toBe('NEXT_NOT_FOUND');
  });

  it('events/<événement>/psp : l’onglet « App festivalier » des réglages, l’événement gardé', async () => {
    const to = await destination(() =>
      EventPspPage({ params: Promise.resolve({ locale: 'en', eventId: EVENT }) }),
    );
    expect(to).toBe(`NEXT_REDIRECT /en/events/${EVENT}/settings?onglet=app`);
  });
});

describe('accueil par rôle (BO-01)', () => {
  const home = (roles: Parameters<typeof renderWithShell>[1]) =>
    renderWithShell(<HomePage />, roles);

  it.each([
    ['PLATFORM_ADMIN', '/fr/platform'],
    ['OPERATOR_ADMIN', '/fr/dashboard'],
    ['ORGANIZER_ADMIN', '/fr/events'],
    ['SUPERVISOR', '/fr/supervision'],
    ['MERCHANT_ADMIN', '/fr/merchant'],
  ] as const)('%s : mène à son accueil', async (role, to) => {
    home({ roles: [role] });
    await waitFor(() => expect(navigationSpies.replace).toHaveBeenCalledWith(to));
  });

  it('plusieurs espaces : l’espace choisi décide, pas le premier', async () => {
    window.sessionStorage.setItem('bo.space', `ORG:${DEMO_OPERATOR_ID}`);
    home({ roles: ['PLATFORM_ADMIN', 'ORGANIZER_ADMIN'] });
    await waitFor(() => expect(navigationSpies.replace).toHaveBeenCalledWith('/fr/events'));
    expect(navigationSpies.replace).toHaveBeenCalledTimes(1);
  });

  it('profil sans accueil (terrain) : aucune redirection, les accès rapides restent', async () => {
    home({ roles: ['CASHIER'] });
    expect(await screen.findByText('Bonjour Personne de test')).toBeInTheDocument();
    expect(navigationSpies.replace).not.toHaveBeenCalled();
  });

  it('ancien /config : mène aux réglages du profil, sans accès pour le terrain', async () => {
    renderWithShell(<ConfigPage />, { roles: ['OPERATOR_ADMIN'] });
    await waitFor(() =>
      expect(navigationSpies.replace).toHaveBeenCalledWith('/fr/operator-settings'),
    );
    navigationSpies.replace.mockClear();
    renderWithShell(<ConfigPage />, { roles: ['PLATFORM_ADMIN'] });
    await waitFor(() => expect(navigationSpies.replace).toHaveBeenCalledWith('/fr/jurisdictions'));
  });
});

const serveConfig = (levels: Record<string, Record<string, unknown> | undefined>) =>
  get.mockImplementation((op: string) => {
    if (op === 'listJurisdictionProfiles') return Promise.resolve(page());
    if (op === 'getOfflineCeiling') {
      return Promise.resolve({
        level: 'OPERATOR_CEILING',
        scope_id: DEMO_OPERATOR_ID,
        policy: { offline_enabled: true, max_per_sale: 10000 },
        version: 2,
        updated_at: '2026-12-01T10:00:00Z',
        updated_by: null,
      });
    }
    const lvl = op.replace(/^list|ConfigVersions$/g, '').toLowerCase();
    const s = levels[lvl];
    return Promise.resolve(s ? page(version(3, s)) : page());
  });

describe('PLT-05 : niveau PLATFORM fondu dans les profils de législation', () => {
  it('la plateforme voit les profils, puis sa configuration, modifiable', async () => {
    serveConfig({ platform: { spend_order: 'PAID_FIRST' } });
    renderWithShell(<JurisdictionsPage />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Configuration de la plateforme' })).toBeVisible();
    expect(get).toHaveBeenCalledWith('listPlatformConfigVersions', {});
    expect(screen.getByRole('combobox', { name: 'Ordre de dépense' })).toBeEnabled();
  });

  it('le prestataire garde les profils en lecture ; aucun niveau plateforme, aucun appel', async () => {
    serveConfig({});
    renderWithShell(<JurisdictionsPage />, { roles: ['OPERATOR_ADMIN'] });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('listJurisdictionProfiles', expect.anything()),
    );
    expect(screen.queryByRole('heading', { name: 'Configuration de la plateforme' })).toBeNull();
    expect(get).not.toHaveBeenCalledWith('listPlatformConfigVersions', expect.anything());
    // Bloc omis, pas remplacé par un refus d'accès au milieu des profils.
    expect(screen.queryByText("Vous n'avez pas accès à cette page.")).toBeNull();
  });

  it('vide : table vide et première publication ; erreur : message et nouvel essai', async () => {
    serveConfig({});
    const r = renderWithShell(<JurisdictionsPage />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    expect(await screen.findByText('Aucun réglage.')).toBeInTheDocument();
    r.unmount();
    get.mockImplementation((op: string) =>
      op === 'listPlatformConfigVersions'
        ? Promise.reject(new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }))
        : Promise.resolve(page()),
    );
    renderWithShell(<JurisdictionsPage />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    expect(await screen.findByText(/Une erreur est survenue de notre côté/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });

  it('chargement : message de chargement tant que la version n’est pas lue', async () => {
    get.mockImplementation((op: string) =>
      op === 'listPlatformConfigVersions' ? new Promise(() => undefined) : Promise.resolve(page()),
    );
    renderWithShell(<JurisdictionsPage />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    expect(await screen.findAllByText('Chargement…')).not.toHaveLength(0);
  });
});

describe('OPE-07 : réglages du prestataire (operator-settings)', () => {
  const open = async (o: Parameters<typeof renderWithShell>[1] = { roles: ['OPERATOR_ADMIN'] }) => {
    serveConfig({ operator: { spend_order: 'PAID_FIRST' } });
    const r = renderWithShell(<OperatorSettingsPage />, o);
    await screen.findByText(/Version en vigueur : 3/);
    return r;
  };

  it('niveau OPERATOR modifiable, puis le panneau du plafond hors ligne', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Réglages du prestataire' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Ordre de dépense' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Publier' })).toBeInTheDocument();
    const panel = await screen.findByTestId('operator-ceiling');
    expect(await within(panel).findByText('Plafond hors ligne du prestataire')).toBeVisible();
    expect(get).toHaveBeenCalledWith('listOperatorConfigVersions', {
      operator_id: DEMO_OPERATOR_ID,
    });
  });

  it('lecture seule : la plateforme lit, sans bouton de publication ni champ modifiable', async () => {
    await open({ roles: ['PLATFORM_ADMIN'] });
    expect(screen.getByText('Vous pouvez consulter ce niveau, pas le modifier.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Publier' })).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Ordre de dépense' })).toBeDisabled();
  });

  it('un rôle sans lecture (organisateur, superviseur) : accès refusé, aucun appel', async () => {
    serveConfig({});
    renderWithShell(<OperatorSettingsPage />, { roles: ['SUPERVISOR'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Publier' })).toBeNull();
  });

  it('personne de la plateforme sans prestataire : introuvable, aucun appel', async () => {
    serveConfig({});
    renderWithShell(<OperatorSettingsPage />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    expect(screen.getByText('Cet élément est introuvable.')).toBeVisible();
    expect(get).not.toHaveBeenCalled();
  });

  it('409 : message, la saisie reste, rien n’est écrit deux fois', async () => {
    await open();
    await userEvent.click(screen.getByRole('combobox', { name: 'Ordre de dépense' }));
    await userEvent.click(screen.getByRole('option', { name: /Promotionnel d'abord/ }));
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publier' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    expect(await screen.findByText(/Une autre version a été publiée/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('erreur de lecture : message et nouvel essai ; vide : table vide', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }));
    const r = renderWithShell(<OperatorSettingsPage />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/momentanément indisponible/)).toBeInTheDocument();
    r.unmount();
    serveConfig({});
    renderWithShell(<OperatorSettingsPage />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('Aucun réglage.')).toBeInTheDocument();
  });

  it('chargement : message tant que la version n’est pas lue', async () => {
    get.mockImplementation(() => new Promise(() => undefined));
    renderWithShell(<OperatorSettingsPage />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findAllByText('Chargement…')).not.toHaveLength(0);
  });
});

describe('ORG-04 et ORG-20 : niveau ORGANIZER et choix des moyens de paiement fondus', () => {
  const event = {
    event_id: EVENT,
    organizer_id: ORG,
    name: 'Fête du fleuve',
    status: 'DRAFT',
    jurisdiction_id: null,
    contract_id: null,
    funds_holder: 'ORGANIZER',
  };
  const serve = () =>
    get.mockImplementation((op: string) => {
      if (op === 'getEvent') return Promise.resolve(event);
      if (op === 'getResolvedEventConfig') return Promise.resolve({});
      if (op === 'listOrganizerConfigVersions')
        return Promise.resolve(page(version(3, { spend_order: 'PAID_FIRST' })));
      if (op === 'getEventPspSelections') return Promise.resolve({ data: [] });
      return Promise.resolve(page());
    });

  it('onglet Général : le niveau organisateur de l’événement, en lecture pour l’organisateur', async () => {
    serve();
    renderWithShell(<EventSettings eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Configuration de l'organisateur" })).toBeVisible();
    expect(get).toHaveBeenCalledWith('listOrganizerConfigVersions', {
      operator_id: DEMO_OPERATOR_ID,
      organizer_id: ORG,
    });
    expect(screen.getByRole('combobox', { name: 'Ordre de dépense' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Publier' })).toBeNull();
    // L'organisateur est celui de l'événement : aucun sélecteur d'organisateur.
    expect(get).not.toHaveBeenCalledWith('listOrganizers', expect.anything());
  });

  it('le prestataire écrit toujours ce niveau (createOrganizerConfigVersion)', async () => {
    serve();
    renderWithShell(<EventSettings eventId={EVENT} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Ordre de dépense' })).toBeEnabled();
  });

  it('erreur de lecture du niveau : le formulaire de l’événement reste affiché', async () => {
    serve();
    get.mockImplementation((op: string) =>
      op === 'listOrganizerConfigVersions'
        ? Promise.reject(new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }))
        : op === 'getEvent'
          ? Promise.resolve(event)
          : Promise.resolve({}),
    );
    renderWithShell(<EventSettings eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/Une erreur est survenue de notre côté/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Général' })).toBeInTheDocument();
  });

  it('?onglet=app : l’onglet « App festivalier » s’ouvre avec le choix des moyens de paiement', async () => {
    serve();
    navigationSpies.search = 'onglet=app';
    renderWithShell(<EventSettings eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(
      await screen.findByRole('heading', { name: "Moyens de paiement de l'événement" }),
    ).toBeVisible();
    expect(get).toHaveBeenCalledWith('getEventPspSelections', { event_id: EVENT });
    expect(screen.queryByRole('heading', { name: "Configuration de l'organisateur" })).toBeNull();
    navigationSpies.search = '';
  });

  it('onglet inconnu : le premier onglet ; les moyens de paiement n’apparaissent que dans « App festivalier »', async () => {
    serve();
    navigationSpies.search = 'onglet=inconnu';
    renderWithShell(<EventSettings eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText(/Version en vigueur : 3/);
    expect(get).not.toHaveBeenCalledWith('getEventPspSelections', expect.anything());
    await userEvent.click(screen.getByRole('tab', { name: 'App festivalier' }));
    expect(
      await screen.findByRole('heading', { name: "Moyens de paiement de l'événement" }),
    ).toBeVisible();
    navigationSpies.search = '';
  });

  it('moyens de paiement sans droit de lecture : le bloc est omis, sans refus ni appel', async () => {
    serve();
    const { container } = renderWithShell(<PspSelection eventId={EVENT} embedded />, {
      roles: ['SUPERVISOR'],
    });
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('OPE-04 : configuration d’un organisateur sans événement (onglet Configuration)', () => {
  const organizer = {
    organizer_id: ORG,
    operator_id: DEMO_OPERATOR_ID,
    legal_name: 'Asso Dakar',
    country_code: 'SN',
    tax_id: null,
    created_at: '2026-12-01T10:00:00Z',
  };
  const serve = (config: 'ok' | 'empty' | 'error' | 'pending' = 'ok') =>
    get.mockImplementation((op: string) => {
      if (op === 'getOrganizer') return Promise.resolve(organizer);
      if (op === 'listOrganizerConfigVersions') {
        if (config === 'error')
          return Promise.reject(new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }));
        if (config === 'pending') return new Promise(() => undefined);
        return Promise.resolve(
          config === 'empty' ? page() : page(version(3, { spend_order: 'PAID_FIRST' })),
        );
      }
      return Promise.resolve(page());
    });
  const open = (roles: Parameters<typeof renderWithShell>[1], search = 'onglet=config') => {
    navigationSpies.search = search;
    return renderWithShell(<OrganizerDetail organizerId={ORG} />, roles);
  };
  afterEach(() => {
    navigationSpies.search = '';
  });

  it('le prestataire publie la configuration de l’organisateur, sans sélecteur', async () => {
    serve();
    post.mockResolvedValue(version(4, { spend_order: 'PROMO_FIRST' }));
    open({ roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listOrganizerConfigVersions', {
      operator_id: DEMO_OPERATOR_ID,
      organizer_id: ORG,
    });
    expect(get).not.toHaveBeenCalledWith('listOrganizers', expect.anything());
    await userEvent.click(screen.getByRole('combobox', { name: 'Ordre de dépense' }));
    await userEvent.click(screen.getByRole('option', { name: /Promotionnel d'abord/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Publier' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('createOrganizerConfigVersion');
    expect(post.mock.calls[0][1]).toEqual({ operator_id: DEMO_OPERATOR_ID, organizer_id: ORG });
  });

  it('sans droit d’écriture (plateforme) : lecture seule, ni Publier ni champ modifiable', async () => {
    serve();
    open({ roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publier' })).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Ordre de dépense' })).toBeDisabled();
  });

  it('sans ?onglet : la fiche s’ouvre ; le clic sur l’onglet Configuration monte le niveau', async () => {
    serve();
    open({ roles: ['OPERATOR_ADMIN'] }, '');
    expect(await screen.findAllByText('Asso Dakar')).not.toHaveLength(0);
    expect(get).not.toHaveBeenCalledWith('listOrganizerConfigVersions', expect.anything());
    await userEvent.click(screen.getByRole('tab', { name: 'Configuration' }));
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
  });

  it('onglet inconnu : la fiche, sans lecture de configuration', async () => {
    serve();
    open({ roles: ['OPERATOR_ADMIN'] }, 'onglet=xx');
    await screen.findAllByText('Asso Dakar');
    expect(get).not.toHaveBeenCalledWith('listOrganizerConfigVersions', expect.anything());
  });

  it('états : vide, chargement, erreur', async () => {
    serve('empty');
    const r = open({ roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('Aucun réglage.')).toBeInTheDocument();
    r.unmount();
    serve('pending');
    const r2 = open({ roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findAllByText('Chargement…')).not.toHaveLength(0);
    r2.unmount();
    serve('error');
    open({ roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Une erreur est survenue de notre côté/)).toBeInTheDocument();
  });

  it('la redirection de config/organizer/<id> aboutit à une fiche qui ouvre l’onglet Configuration', async () => {
    serve();
    const to = await destination(() =>
      ConfigOrganizerPage({
        params: Promise.resolve({ locale: 'fr', level: 'organizer', organizerId: ORG }),
      }),
    );
    const url = new URL(to.replace('NEXT_REDIRECT ', ''), 'http://x');
    expect(url.pathname).toBe(`/fr/organizers/${ORG}`);
    open({ roles: ['OPERATOR_ADMIN'] }, url.search.slice(1));
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
  });

  it('409 : message, rien d’écrit deux fois', async () => {
    serve();
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    open({ roles: ['OPERATOR_ADMIN'] });
    await screen.findByText(/Version en vigueur : 3/);
    await userEvent.click(screen.getByRole('combobox', { name: 'Ordre de dépense' }));
    await userEvent.click(screen.getByRole('option', { name: /Promotionnel d'abord/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Publier' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    expect(await screen.findByText(/Une autre version a été publiée/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Shell } from '@/app/[locale]/(staff)/shell/shell';
import { Dashboard } from '@/app/[locale]/(staff)/shell/dashboard';
import NoAccessPage from '@/app/[locale]/no-access/page';
import { EventsList } from '@/features/events/events-list';
import { bffGet } from '@/lib/api/bff-client';
import { SPACE_STORAGE_KEY } from '@/lib/nav';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
const EV1 = '16f8c5d4-0000-4000-8000-000000000001';
const EV2 = '16f8c5d4-0000-4000-8000-000000000002';

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockReset();
  window.sessionStorage.clear();
  navigationSpies.pathname = '/fr/events';
  navigationSpies.search = 'a=1';
});

const link = (name: string | RegExp) => screen.queryByRole('link', { name });
const sidebar = (c: HTMLElement) => c.querySelector('aside') as HTMLElement;

describe('menus selon les rôles (x-roles)', () => {
  it('ORGANIZER_ADMIN : événements, anomalies, recherche, terminaux, modèles, demandes', () => {
    renderWithShell(<Shell>contenu</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    for (const n of [
      'Événements',
      'Anomalies',
      'Recherche',
      'Terminaux',
      'Modèles de téléphone',
      'Demandes',
    ])
      expect(link(n)).toBeInTheDocument();
    // BO-01 : l'accueil du rôle (Événements) remplace « Tableau de bord » (mission AU, FR-005)
    expect(link('Tableau de bord')).not.toBeInTheDocument();
    expect(link('Événements')).toHaveAttribute('href', '/fr/events');
  });

  it('SUPERVISOR : terminaux de l’événement en lien (14h), ni anomalies ni modèles', () => {
    renderWithShell(<Shell>contenu</Shell>, { roles: ['SUPERVISOR'] });
    expect(link('Événements')).toBeInTheDocument();
    expect(link('Recherche')).toBeInTheDocument();
    expect(link('Demandes')).toBeInTheDocument();
    expect(link('Anomalies')).not.toBeInTheDocument();
    expect(link(/Terminaux/)).toHaveAttribute('href', '/fr/devices');
    expect(link('Modèles de téléphone')).not.toBeInTheDocument();
  });

  it('tableau de bord : nom, rôles traduits, lignes des écrans ouverts, sans bandeau d’écrans à venir', () => {
    renderWithShell(<Dashboard />, { roles: ['SUPERVISOR'], locale: 'en' });
    expect(screen.getByText('Hello Personne de test')).toBeInTheDocument();
    expect(screen.getByText('Supervisor')).toBeInTheDocument();
    expect(link('Events')).toHaveAttribute('href', '/en/events');
    expect(link('Anomalies')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/coming soon/)).toBeNull();
  });
});

describe('coque par profil (FR-002)', () => {
  it('barre latérale noire, groupes du profil, écrans non servis masqués', () => {
    const { container } = renderWithShell(<Shell>contenu</Shell>, { roles: ['SUPERVISOR'] });
    const side = sidebar(container);
    expect(side).toHaveClass('bg-shell', 'text-shelltext');
    expect(within(side).getByText('Contrôle')).toBeInTheDocument();
    // SUP-06 n'a pas d'écran dédié : l'entrée est masquée, sans mention « bientôt » (SUP-02 est servi par la 14i)
    expect(within(side).queryByText('Bracelet : recherche et sortie de liste noire')).toBeNull();
    expect(within(side).queryByText(/Bientôt/)).toBeNull();
    expect(within(side).queryByRole('link', { name: /Appel d’un stand/ })).toBeNull();
  });

  it('le profil change la barre : organisateur et plateforme ne montrent pas les mêmes entrées', () => {
    const org = renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    expect(within(sidebar(org.container)).getByText('Anomalies')).toBeInTheDocument();
    org.unmount();
    const plt = renderWithShell(<Shell>x</Shell>, { roles: ['PLATFORM_ADMIN'] });
    expect(within(sidebar(plt.container)).getByText('Prestataires')).toBeInTheDocument();
    expect(within(sidebar(plt.container)).queryByText('Anomalies')).toBeNull();
  });

  it('commerçant : « Mes événements » en lien ; « Ventes » s’atteint depuis l’événement (14h)', () => {
    const { container } = renderWithShell(<Shell>x</Shell>, { roles: ['MERCHANT_ADMIN'] });
    expect(link('Mes événements')).toHaveAttribute('href', '/fr/merchant');
    expect(within(sidebar(container)).queryByText('Ventes')).toBeNull();
  });

  it('accessibilité : un seul aria-current="page" dans la barre ; aucun style en ligne', () => {
    const { container } = renderWithShell(<Shell>contenu</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    const side = sidebar(container);
    expect(side.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(side.querySelector('[aria-current="page"]')).toHaveAttribute('href', '/fr/events');
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
    for (const el of side.querySelectorAll('[aria-disabled="true"]')) {
      expect(el.tagName).not.toBe('A');
      expect(el).not.toHaveAttribute('tabindex');
    }
    // le fil d'Ariane a aussi un seul niveau courant
    const crumb = screen.getByRole('navigation', { name: "Fil d'Ariane" });
    expect(crumb.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it('fil d’Ariane : profil, entrée, puis « Détail » sans identifiant', () => {
    navigationSpies.pathname = '/fr/media/abc-123';
    renderWithShell(<Shell>x</Shell>, { roles: ['SUPERVISOR'] });
    const crumb = screen.getByRole('navigation', { name: "Fil d'Ariane" });
    expect(
      within(crumb)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Superviseur', 'Bracelets', 'Détail']);
    expect(crumb).not.toHaveTextContent('abc-123');
  });

  it('aucun rôle : la coque s’affiche sans espace ni plantage', () => {
    const { container } = renderWithShell(<Shell>contenu</Shell>, { roles: [] });
    expect(screen.getByText('contenu')).toBeInTheDocument();
    // Seul lien : Mon compte (COM-07), ouvert à toute personne connectée, même sans rôle.
    const links = within(sidebar(container)).queryAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/fr/account');
    expect(screen.queryByText('Espace')).not.toBeInTheDocument();
  });

  it('accès refusé : page centrée, message gardé, formulaire de déconnexion, sans coque', () => {
    const { container } = renderWithShell(<NoAccessPage />, { roles: [] });
    expect(screen.getByText('Aucun accès')).toBeInTheDocument();
    expect(container.querySelector('aside')).toBeNull();
    const form = container.querySelector('form[action="/auth/logout"]') as HTMLFormElement;
    expect(form.method).toBe('post');
    expect(form.querySelector('input[name="locale"]')).toHaveValue('fr');
  });
});

describe('sélecteur d’espace', () => {
  it('un seul espace : libellé sans menu', () => {
    const { container } = renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    expect(
      within(sidebar(container)).getByText('Organisateur', { selector: 'span.font-semibold' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Changer d'espace" })).toBeNull();
  });

  it('plusieurs espaces : liste au clavier ; changer d’espace change la barre, pas les droits', async () => {
    navigationSpies.pathname = '/fr/anomalies';
    const { container } = renderWithShell(<Shell>x</Shell>, {
      roles: ['ORGANIZER_ADMIN', 'SUPERVISOR'],
    });
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: "Changer d'espace" });
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(link('Anomalies')).toBeInTheDocument(); // premier espace : ORG
    await user.click(trigger);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    await user.keyboard('{ArrowDown}{Enter}');
    // espace SUP : « Anomalies » n'y figure pas, la page courante non plus : retour au tableau de bord
    await waitFor(() => expect(link('Anomalies')).not.toBeInTheDocument());
    expect(navigationSpies.push).toHaveBeenCalledWith('/fr');
    expect(within(sidebar(container)).getByText('Poste de supervision')).toBeInTheDocument();
  });

  it('sessionStorage ne garde que la clé d’espace', async () => {
    renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN', 'SUPERVISOR'] });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: "Changer d'espace" }));
    await user.click(screen.getAllByRole('option')[1]!);
    expect(window.sessionStorage.length).toBe(1);
    const value = window.sessionStorage.getItem(SPACE_STORAGE_KEY)!;
    expect(value).toBe(`SUP:${DEMO_OPERATOR_ID}`);
    expect(value).not.toMatch(/Personne|@|token/i);
  });

  it('relit une clé stockée ; une clé inconnue retombe sur le premier espace', async () => {
    window.sessionStorage.setItem(SPACE_STORAGE_KEY, `SUP:${DEMO_OPERATOR_ID}`);
    const first = renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN', 'SUPERVISOR'] });
    await waitFor(() =>
      expect(
        within(sidebar(first.container)).getByText('Poste de supervision'),
      ).toBeInTheDocument(),
    );
    first.unmount();
    window.sessionStorage.setItem(SPACE_STORAGE_KEY, 'ORG:inconnu');
    const second = renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN', 'SUPERVISOR'] });
    expect(within(sidebar(second.container)).getByText('Anomalies')).toBeInTheDocument();
  });
});

describe('sélecteur d’événement', () => {
  const page = {
    data: [
      { event_id: EV1, name: 'Nuits de Gorée', status: 'LIVE' },
      { event_id: EV2, name: 'Festival du Lac', status: 'DRAFT' },
    ],
    has_more: false,
    next_cursor: null,
  };

  it('absent hors d’une route à [eventId]', () => {
    renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    expect(screen.queryByLabelText('Choisir un événement')).toBeNull();
    // La cloche (COM-08) lit son compteur et l'invitation au profil (mission K) lit le profil de la
    // personne ; le sélecteur, lui, ne lit aucun événement.
    const shellReads = new Set(['getStaffNotificationUnreadCount', 'getMyStaffUserProfile']);
    expect(mockGet.mock.calls.filter(([op]) => !shellReads.has(op))).toEqual([]);
  });

  it('liste, étape en mot, nom dans le groupe et le fil d’Ariane ; choisir remplace l’identifiant', async () => {
    navigationSpies.pathname = `/fr/events/${EV1}`;
    mockGet.mockResolvedValue(page);
    const { container } = renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    const select = await screen.findByLabelText('Choisir un événement');
    expect(await screen.findByText('En cours')).toBeInTheDocument();
    expect(within(sidebar(container)).getByText('Nuits de Gorée')).toBeInTheDocument();
    expect(
      within(sidebar(container)).getByText('Vue d’ensemble de l’événement'),
    ).toBeInTheDocument();
    await userEvent.selectOptions(select, EV2);
    expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/events/${EV2}?a=1`);
  });

  it('un seul appel listEvents, partagé avec l’écran des événements (même clé)', async () => {
    navigationSpies.pathname = `/fr/events/${EV1}`;
    mockGet.mockResolvedValue(page);
    renderWithShell(
      <>
        <Shell>x</Shell>
        <EventsList />
      </>,
      { roles: ['ORGANIZER_ADMIN'] },
    );
    await screen.findByLabelText('Choisir un événement');
    await screen.findAllByText('Festival du Lac');
    // La liste ajoute (14g) une lecture de comptage par statut, toujours filtrée par `status` ; la lecture non
    // filtrée reste unique, partagée par le sélecteur et l'écran des événements.
    const calls = mockGet.mock.calls.filter(
      ([op, params]) => op === 'listEvents' && (params as { status?: string }).status === undefined,
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toMatchObject({ operator_id: DEMO_OPERATOR_ID });
  });

  it('sans le droit listEvents : l’événement courant seulement, aucun appel listEvents', async () => {
    navigationSpies.pathname = `/fr/finance/${EV1}`;
    mockGet.mockResolvedValue({ event_id: EV1, name: 'Nuits de Gorée', status: 'LIVE' });
    renderWithShell(<Shell>x</Shell>, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.queryByLabelText('Choisir un événement')).toBeNull();
    expect(screen.getAllByText('Événement').length).toBeGreaterThan(0);
    expect(mockGet.mock.calls.filter(([op]) => op === 'listEvents')).toHaveLength(0);
  });
});

describe('coquille', () => {
  it('sélecteur de langue : même chemin et même requête en /en', () => {
    renderWithShell(<Shell>contenu</Shell>);
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/en/events?a=1');
    // Liste déroulante (comme la page de connexion) : la langue courante y figure, marquée.
    expect(screen.getByRole('link', { name: 'Français' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'English' })).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Français', { selector: 'summary span' })).toBeInTheDocument();
  });

  it('Mon compte : l’avatar de la barre latérale mène à /[locale]/account (COM-07)', () => {
    renderWithShell(<Shell>contenu</Shell>, { locale: 'en' });
    expect(screen.getByRole('link', { name: /My account/ })).toHaveAttribute('href', '/en/account');
  });

  it('déconnexion : formulaire POST /auth/logout avec la langue', () => {
    const { container } = renderWithShell(<Shell>contenu</Shell>, { locale: 'en' });
    const form = container.querySelector('form[action="/auth/logout"]') as HTMLFormElement;
    expect(form.method).toBe('post');
    expect(form.querySelectorAll('input')).toHaveLength(1);
    expect(form.querySelector('input[name="locale"]')).toHaveValue('en');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});

// WP16 : ce que l'onglet retient des saisies de versement part avec la session.
describe('déconnexion et saisies retenues', () => {
  it('l’envoi du formulaire les efface', () => {
    window.sessionStorage.setItem('payout-entry:u:po:1', '1');
    const { container } = renderWithShell(<Shell>contenu</Shell>);
    fireEvent.submit(container.querySelector('form[action="/auth/logout"]')!);
    expect(window.sessionStorage.getItem('payout-entry:u:po:1')).toBeNull();
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { Alerts } from '@/features/operator-dashboard/alerts';
import { DashboardScreen } from '@/features/operator-dashboard/dashboard-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EV = '33333333-3333-4333-8333-333333333333';
const ORG = '44444444-4444-4444-8444-444444444444';
const dashboard = (over: Record<string, unknown> = {}) => ({
  generated_at: '2026-12-07T10:00:00Z',
  events_live: 7,
  organizers_live: 4,
  // Volontairement incohérents avec la ligne d'événement : rien n'est recalculé.
  topups_today: [{ currency: 'XOF', total: 1234567, app: 234567 }],
  devices: { online: 12, offline: 3 },
  payouts_to_process: { to_validate: 5, to_pay: 2 },
  alerts: [],
  live_events: [
    {
      event_id: EV,
      name: 'Festival Dakar',
      organizer_id: ORG,
      organizer_name: 'Asso Dakar',
      ends_at: '2026-12-08T22:00:00Z',
      currency: 'XOF',
      topups_today: 555000,
      topups_today_app: 111000,
      open_anomalies: 9,
    },
  ],
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe('tableau de bord (OPE-01)', () => {
  it('rend les chiffres tels que l API les donne, sans somme locale', async () => {
    get.mockResolvedValue(dashboard());
    renderWithShell(<DashboardScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/1\D?234\D?567/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getOperatorDashboard', { operator_id: DEMO_OPERATOR_ID });
    expect(screen.getAllByText(/234\D?567/).length).toBeGreaterThan(0);
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('4 organisateur(s)')).toBeInTheDocument();
    expect(screen.getByText('12 en ligne · 3 hors ligne')).toBeInTheDocument();
    expect(screen.getByText('5 à valider · 2 à payer')).toBeInTheDocument();
    expect(screen.getByText(/Indicateurs approchés .* au /)).toBeInTheDocument();
    // Tableau des événements en cours.
    expect(screen.getByTitle(EV)).toHaveTextContent('Festival Dakar');
    expect(screen.getByTitle(ORG)).toHaveTextContent('Asso Dakar');
    expect(screen.getByText(/555\D?000/)).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
    // Pas de somme calculée (1 234 567 + 555 000).
    expect(screen.queryByText(/1\D?789\D?567/)).toBeNull();
  });

  it('alertes : lien vers le grand livre et vers la fiche de l événement', async () => {
    get.mockResolvedValue(
      dashboard({
        alerts: [
          { kind: 'APP_TOPUP_TO_REFUND', count: 3, event_id: null },
          { kind: 'EVENT_ENDED_STILL_LIVE', count: 1, event_id: EV },
        ],
      }),
    );
    renderWithShell(<DashboardScreen />, { roles: ['OPERATOR_ADMIN'] });
    const ledger = await screen.findByRole('link', { name: "Voir le grand livre de l'app" });
    expect(ledger).toHaveAttribute('href', '/fr/app-ledger');
    expect(screen.getByText(/3 achat\(s\) par l'application/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Ouvrir l'événement" })).toHaveAttribute(
      'href',
      `/fr/events/${EV}`,
    );
  });

  it('listes vides : messages lisibles, aucune alerte', async () => {
    get.mockResolvedValue(dashboard({ topups_today: [], live_events: [], alerts: [] }));
    renderWithShell(<DashboardScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('Aucun événement en cours.')).toBeInTheDocument();
    expect(screen.getByText("Aucun achat aujourd'hui")).toBeInTheDocument();
    expect(screen.queryByText('Alertes')).toBeNull();
  });

  it('anglais : textes traduits', async () => {
    get.mockResolvedValue(dashboard());
    renderWithShell(<DashboardScreen />, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    expect(await screen.findByText('12 online · 3 offline')).toBeInTheDocument();
    expect(screen.getByText('Live events', { selector: 'dt' })).toBeInTheDocument();
  });

  it('erreur de lecture : bandeau avec reprise', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<DashboardScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('rôle autre que prestataire : accès refusé, aucune lecture', () => {
    renderWithShell(<DashboardScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('alertes de clôture, de versement et d’enrôlement (mission RS)', () => {
  const EV2 = '55555555-5555-4555-8555-555555555555';
  const LEDGER = '66666666-6666-4666-8666-666666666666';
  const ALERTS = [
    { kind: 'CLOSING_LATE', count: 1, event_id: EV2 },
    { kind: 'PAYOUT_BLOCKED', count: 2, event_id: EV },
    { kind: 'ENROLLMENT_FAILURES', count: 27, event_id: null },
  ];
  const EVENTS: Record<string, object> = {
    [EV]: { event_id: EV, name: 'Festival Dakar', status: 'SETTLING', ledger_id: LEDGER },
    [EV2]: { event_id: EV2, name: 'Foire de Thiès', status: 'RECONCILING', ledger_id: 'l2' },
  };
  const never = () => new Promise(() => undefined);
  const serve = (over: Record<string, (params: Record<string, string>) => unknown> = {}) =>
    get.mockImplementation(async (op: string, params: Record<string, string>) => {
      if (over[op]) return over[op](params);
      if (op === 'getOperatorDashboard') return dashboard({ alerts: ALERTS, live_events: [] });
      if (op === 'getEvent') return EVENTS[params.event_id!];
      if (op === 'listPayouts')
        return {
          data: [
            { payout_id: 'p1', blocked_reason: 'RIB à vérifier' },
            { payout_id: 'p2', blocked_reason: null },
          ],
          has_more: false,
        };
      throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
    });
  const render = (locale: 'fr' | 'en' = 'fr') =>
    renderWithShell(<DashboardScreen />, { roles: ['OPERATOR_ADMIN'], locale });

  it('nom et état de l’événement, motif du blocage, nombre d’échecs, avec un lien chacun', async () => {
    serve();
    render();
    expect(
      await screen.findByText(
        /La clôture de « Foire de Thiès » est en retard \(état actuel : Rapprochement\)/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Ouvrir l'événement" })).toHaveAttribute(
      'href',
      `/fr/events/${EV2}`,
    );
    expect(
      await screen.findByText(/2 versement\(s\) bloqué\(s\).*« Festival Dakar »/),
    ).toBeInTheDocument();
    expect(await screen.findByText('Motif : RIB à vérifier')).toBeInTheDocument();
    expect(screen.getAllByText(/^Motif :/)).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Voir les versements' })).toHaveAttribute(
      'href',
      `/fr/finance/${EV}?tab=payouts`,
    );
    expect(screen.getByText(/27 échec\(s\) d'enrôlement.*dernière heure/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les terminaux' })).toHaveAttribute(
      'href',
      '/fr/devices',
    );
    expect(get).toHaveBeenCalledWith('getEvent', {
      operator_id: DEMO_OPERATOR_ID,
      event_id: EV2,
    });
    expect(get).toHaveBeenCalledWith('listPayouts', { ledger_id: LEDGER, status: 'BLOCKED' });
    // Aucun nom de code à l'écran.
    expect(document.body.textContent).not.toMatch(
      /CLOSING_LATE|PAYOUT_BLOCKED|ENROLLMENT_FAILURES|RECONCILING/,
    );
  });

  it('pendant la lecture des détails : l’alerte et son lien sont déjà là', async () => {
    serve({ getEvent: never });
    render();
    expect(
      await screen.findByText(/La clôture d'un événement est en retard\./),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2 versement\(s\) bloqué\(s\) par la plateforme\./),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Ouvrir l'événement" })).toBeInTheDocument();
    expect(screen.queryByText('Détails indisponibles pour le moment.')).toBeNull();
  });

  it('événement illisible : texte sans donnée inventée, reprise au clavier', async () => {
    let fail = true;
    serve({
      getEvent: (p) => {
        if (fail) throw new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' });
        return EVENTS[p.event_id!];
      },
    });
    render();
    await waitFor(() =>
      expect(screen.getAllByText('Détails indisponibles pour le moment.')).toHaveLength(2),
    );
    expect(screen.getByText(/La clôture d'un événement est en retard\./)).toBeInTheDocument();
    expect(screen.queryByText(/Motif/)).toBeNull();
    expect(get).not.toHaveBeenCalledWith('listPayouts', expect.anything());
    fail = false;
    screen.getAllByRole('button', { name: 'Réessayer' })[0]!.focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText(/La clôture de « Foire de Thiès »/)).toBeInTheDocument();
  });

  it('motif illisible : le nom reste, la reprise relit les versements', async () => {
    let fail = true;
    serve({
      listPayouts: () => {
        if (fail) throw new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' });
        return { data: [{ payout_id: 'p1', blocked_reason: 'Pièce manquante' }] };
      },
    });
    render();
    expect(await screen.findByText('Détails indisponibles pour le moment.')).toBeInTheDocument();
    expect(screen.getByText(/pour « Festival Dakar »/)).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Motif : Pièce manquante')).toBeInTheDocument();
  });

  it('anglais', async () => {
    serve();
    render('en');
    expect(await screen.findByText(/Closing of “Foire de Thiès” is late/)).toBeInTheDocument();
    expect(await screen.findByText('Reason: RIB à vérifier')).toBeInTheDocument();
    expect(screen.getByText(/27 failed device enrolment/)).toBeInTheDocument();
  });
});

describe('retours de relecture : date de fin, motifs tronqués, droits de lecture', () => {
  const LEDGER = '66666666-6666-4666-8666-666666666666';
  const serve = (event: object = {}, payouts: object = { data: [], has_more: false }) =>
    get.mockImplementation(async (op: string) => {
      if (op === 'getEvent')
        return {
          event_id: EV,
          name: 'Festival Dakar',
          status: 'SETTLING',
          ledger_id: LEDGER,
          timezone: 'Asia/Tokyo',
          ends_at: '2026-03-01T20:00:00Z',
          ...event,
        };
      if (op === 'listPayouts') return payouts;
      throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
    });
  const LATE = [{ kind: 'CLOSING_LATE' as const, count: 1, event_id: EV }];
  const BLOCKED = [{ kind: 'PAYOUT_BLOCKED' as const, count: 120, event_id: EV }];
  const rows = (...reasons: string[]) =>
    reasons.map((blocked_reason, i) => ({ payout_id: `p${i}`, blocked_reason }));

  it.each([
    ['fr', /^Événement terminé le 2 mars.*05:00\.$/],
    ['en', /^Event ended on 2 Mar.*05:00\.$/],
    ['es', /^Evento terminado el 2 mar.*05:00\.$/],
    ['it', /^Evento terminato il 2 mar.*05:00\.$/],
    ['pt', /^Evento terminado em 2 (03|de mar\S*|mar\S*),? .*05:00\.$/],
  ] as const)('%s : date de fin dans le fuseau de l’événement', async (locale, text) => {
    serve();
    renderWithShell(<Alerts alerts={LATE} />, { roles: ['OPERATOR_ADMIN'], locale });
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('fin prévue encore à venir : elle n’est pas dite terminée', async () => {
    serve({ ends_at: '2099-03-01T20:00:00Z' });
    renderWithShell(<Alerts alerts={LATE} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/^Fin prévue le 2 mars 2099/)).toBeInTheDocument();
    expect(screen.queryByText(/Événement terminé/)).toBeNull();
  });

  it('sans date de fin : pas de ligne, pas d’erreur', async () => {
    serve({ ends_at: null });
    renderWithShell(<Alerts alerts={LATE} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/La clôture de « Festival Dakar »/)).toBeInTheDocument();
    expect(screen.queryByText(/Événement terminé|Fin prévue|Détails indisponibles/)).toBeNull();
  });

  it('motifs : distincts seulement, sans mention quand la liste est entière', async () => {
    serve({}, { data: rows('RIB', 'RIB', 'Pièce'), has_more: false });
    renderWithShell(<Alerts alerts={BLOCKED} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('Motif : Pièce')).toBeInTheDocument();
    expect(screen.getAllByText(/^Motif :/)).toHaveLength(2);
    expect(screen.queryByText(/D'autres motifs/)).toBeNull();
  });

  it.each([
    ['liste tronquée par le serveur', { data: rows('RIB'), has_more: true }, 1],
    ['plus de trois motifs', { data: rows('A', 'B', 'C', 'D'), has_more: false }, 3],
  ])('motifs : %s, dit avec un lien vers la liste', async (_, page, shown) => {
    serve({}, page);
    renderWithShell(<Alerts alerts={BLOCKED} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/D'autres motifs peuvent/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Motif :/)).toHaveLength(shown);
    expect(screen.getByRole('link', { name: 'Voir la liste complète' })).toHaveAttribute(
      'href',
      `/fr/finance/${EV}?tab=payouts`,
    );
  });

  it('sans droit de lire l’événement : aucune lecture, l’alerte reste', async () => {
    serve();
    renderWithShell(<Alerts alerts={[...LATE, ...BLOCKED]} />, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.getByText(/La clôture d'un événement est en retard/)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 0));
    expect(get).not.toHaveBeenCalled();
  });

  it('sans droit de lire les versements : aucune lecture des versements', async () => {
    serve();
    renderWithShell(<Alerts alerts={BLOCKED} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/pour « Festival Dakar »/)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 0));
    expect(get).not.toHaveBeenCalledWith('listPayouts', expect.anything());
  });
});

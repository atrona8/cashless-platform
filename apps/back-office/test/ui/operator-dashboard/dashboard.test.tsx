jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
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

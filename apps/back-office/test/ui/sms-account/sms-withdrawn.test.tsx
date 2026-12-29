jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { DashboardScreen } from '@/features/operator-dashboard/dashboard-screen';
import { OwnSmsAccountSection } from '@/features/sms-account/sms-account-section';
import { SmsWithdrawnBanner } from '@/features/sms-account/sms-withdrawn-banner';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

// ADR-434, décision du porteur du 28/12/2026 : bandeau quand le compte SMS du prestataire est retiré. Retiré =
// réglage fermé (compte en 403) ET un secret saisi par le prestataire dans SON journal d'audit (la plateforme
// écrit sur sa propre chaîne ; preuve côté API : `sms-operator.spec.ts`).
const get = bffGet as jest.Mock;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] as const };
const WITHDRAWN = /La plateforme a retiré l'autorisation/;
const CLOSED = /La plateforme n'autorise pas l'utilisation/;
// Aucun de ces textes ne dit par quel compte partent les SMS : un compte dédié saisi par la plateforme peut servir.
const PLATFORM_ACCOUNT = /compte de la plateforme/;

const failure = (status: number, code: string) => new ApiFailure({ status, code });
const forbidden = () => failure(403, 'FORBIDDEN');
const down = () => failure(503, 'SERVICE_UNAVAILABLE');
const updated = (changed: Record<string, string>) => ({
  action: 'OPERATOR_SMS_ACCOUNT_UPDATED',
  after: { created: false, changed },
});
const OWN_SECRET = [updated({ sender_id: 'X' }), updated({ secret: 'changed' })];
const DASHBOARD = {
  generated_at: '2026-12-07T10:00:00Z',
  events_live: 0,
  organizers_live: 0,
  topups_today: [],
  devices: { online: 0, offline: 0 },
  payouts_to_process: { to_validate: 0, to_pay: 0 },
  alerts: [],
  live_events: [],
};

/** Réponses par opération : `account` et `history` sont une valeur ou une erreur à lever. */
function serve(account: unknown, history: unknown): void {
  get.mockImplementation((operation: string) => {
    const answer =
      operation === 'getOperatorDashboard'
        ? DASHBOARD
        : operation === 'getOperatorSmsAccount'
          ? account
          : history;
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  });
}
const called = (operation: string) => get.mock.calls.filter(([o]) => o === operation);

beforeEach(() => jest.clearAllMocks());

const settled = async (queryClient: { isFetching(): number }) => {
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
};

describe.each([
  ['accueil', <DashboardScreen key="d" />],
  ['écran du compte SMS', <OwnSmsAccountSection key="s" />],
])('compte SMS retiré : %s', (place, ui) => {
  const open = async (options: Parameters<typeof renderWithShell>[1] = OPERATOR) => {
    const view = renderWithShell(ui, options);
    await settled(view.queryClient);
    return view;
  };

  it('retiré : l’avertissement est affiché, l’historique lu pour son seul prestataire', async () => {
    serve(forbidden(), { data: OWN_SECRET });
    await open();
    expect(await screen.findByText(WITHDRAWN)).toBeVisible();
    expect(screen.getByText(/ne partent pas par le compte que vous aviez saisi/)).toBeVisible();
    expect(screen.queryByText(PLATFORM_ACCOUNT)).toBeNull();
    expect(called('listAuditEvents')).toEqual([
      [
        'listAuditEvents',
        {
          action: 'OPERATOR_SMS_ACCOUNT_UPDATED',
          object_type: 'operator_sms_account',
          object_id: DEMO_OPERATOR_ID,
          limit: 100,
        },
      ],
    ]);
    expect(screen.queryByText(CLOSED)).toBeNull();
  });

  it.each([
    ['aucune écriture du prestataire', []],
    ['des écritures sans secret saisi', [updated({ sender_id: 'X', provider: 'FAKE_A' })]],
  ])('jamais eu de compte à lui (%s) : rien', async (_, data) => {
    serve(forbidden(), { data });
    await open();
    expect(called('listAuditEvents')).toHaveLength(1);
    expect(screen.queryByText(WITHDRAWN)).toBeNull();
  });

  it('autorisation ouverte, compte inactif : rien, historique non lu', async () => {
    serve({ configured: true, sms_mode: 'PLATFORM', active: false }, { data: OWN_SECRET });
    await open();
    expect(called('listAuditEvents')).toHaveLength(0);
    expect(screen.queryByText(WITHDRAWN)).toBeNull();
  });

  it.each([
    ['du compte, serveur en panne', down(), { data: OWN_SECRET }],
    ['du compte, reconnexion', failure(401, 'REAUTH_REQUIRED'), { data: OWN_SECRET }],
    ['du compte, autre refus', failure(403, 'OTHER'), { data: OWN_SECRET }],
    ['de l’historique', forbidden(), down()],
  ])('lecture en échec (%s) : aucun avertissement', async (_, account, history) => {
    serve(account, history);
    await open();
    expect(screen.queryByText(WITHDRAWN)).toBeNull();
    // L'accueil reste entier, sans message d'erreur ajouté par cette lecture.
    if (place === 'accueil') {
      expect(screen.getByText('Tableau de bord')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
});

describe('compte SMS retiré : autres rôles', () => {
  it.each([['PLATFORM_ADMIN'], ['ORGANIZER_ADMIN'], ['SUPERVISOR']] as const)(
    '%s : aucune lecture, aucun avertissement',
    async (role) => {
      serve(forbidden(), { data: OWN_SECRET });
      // Le bandeau seul : l'accueil refuse déjà ces rôles, il ne prouverait rien.
      const view = renderWithShell(<SmsWithdrawnBanner />, { roles: [role] });
      await settled(view.queryClient);
      expect(called('getOperatorSmsAccount')).toHaveLength(0);
      expect(called('listAuditEvents')).toHaveLength(0);
      expect(screen.queryByText(WITHDRAWN)).toBeNull();
    },
  );
});

describe('compte SMS retiré : cinq langues', () => {
  it.each([
    ['en', /The platform has withdrawn/],
    ['es', /La plataforma ha retirado/],
    ['it', /La piattaforma ha revocato/],
    ['pt', /A plataforma retirou/],
  ] as const)('%s', async (locale, text) => {
    serve(forbidden(), { data: OWN_SECRET });
    renderWithShell(<OwnSmsAccountSection />, { ...OPERATOR, locale });
    expect(await screen.findByText(text)).toBeVisible();
  });
});

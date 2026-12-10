jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { AppModeScreen } from '@/features/app-mode/app-mode-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const version = (settings: Record<string, unknown>, n = 3) => ({
  config_version_id: `cv-${n}`,
  version: n,
  valid_from: '2026-12-01T10:00:00Z',
  settings,
});
const EXISTING = {
  heartbeat_seconds: 60,
  card_topup_daily_max_per_card: 100000,
  nested: { a: [1, 2] },
};
const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
  jest.spyOn(console, m).mockImplementation(() => undefined),
);
afterAll(() => consoleSpies.forEach((s) => s.mockRestore()));

function setup(settings: Record<string, unknown> = EXISTING) {
  get.mockResolvedValue({ data: [version(settings)], has_more: false, next_cursor: null });
}
beforeEach(() => {
  jest.clearAllMocks();
  setup();
});
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const radio = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) });
const SAVE = 'Enregistrer le mode';

describe('mode de l app festivalier (OPE-06)', () => {
  it('quatre cartes, valeur courante « Aucun usage » par défaut, aucune mention de chantier', async () => {
    renderWithShell(<AppModeScreen />, OPERATOR);
    await screen.findByText('Aucun usage');
    expect(screen.queryByText(/mission H/)).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(radio('Aucun usage')).toBeChecked();
    expect(get).toHaveBeenCalledWith('listOperatorConfigVersions', expect.anything());
    expect(screen.getByRole('link', { name: 'Gérer les moyens de paiement' })).toHaveAttribute(
      'href',
      '/fr/psp',
    );
  });

  it('la valeur courante est celle de la dernière version du niveau', async () => {
    setup({ ...EXISTING, customer_app_mode: 'MEDIA_TOPUP_QR' });
    renderWithShell(<AppModeScreen />, OPERATOR);
    await screen.findByRole('radio', { name: /^Achat sur bracelet et QR/ });
    expect(radio('Achat sur bracelet et QR')).toBeChecked();
  });

  it('envoie le contenu complet du niveau : aucune clé existante perdue', async () => {
    post.mockResolvedValue(version({ ...EXISTING, customer_app_mode: 'MEDIA_TOPUP' }, 4));
    renderWithShell(<AppModeScreen />, OPERATOR);
    await screen.findByRole('radio', { name: /^Aucun usage/ });
    await userEvent.click(screen.getAllByRole('radio')[1]!);
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('createOperatorConfigVersion');
    expect(post.mock.calls[0][2]).toEqual({
      settings: { ...EXISTING, customer_app_mode: 'MEDIA_TOPUP' },
    });
    expect(await screen.findByText(/Mode enregistré \(version 4\)/)).toBeInTheDocument();
  });

  it('aucun changement : rien à envoyer', async () => {
    renderWithShell(<AppModeScreen />, OPERATOR);
    await screen.findByRole('radio', { name: /^Aucun usage/ });
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('422 APP_MODE_NOT_ALLOWED_IN_PRODUCTION : message sous le choix, lu sur `rule`', async () => {
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        violations: [
          {
            field: 'settings.customer_app_mode',
            rule: 'APP_MODE_NOT_ALLOWED_IN_PRODUCTION',
            requested: 'APP_WALLET',
            limit: 'NONE',
            source: 'OPERATOR',
          },
        ],
      }),
    );
    renderWithShell(<AppModeScreen />, OPERATOR);
    await screen.findByRole('radio', { name: /^Aucun usage/ });
    await userEvent.click(radio("Portefeuille de l'app"));
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(
      await screen.findByText("Ce mode n'est pas autorisé en production."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Mode enregistré \(version/)).toBeNull();
  });

  it('409 : avis de conflit et rechargement des versions', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    renderWithShell(<AppModeScreen />, OPERATOR);
    await screen.findByRole('radio', { name: /^Aucun usage/ });
    await userEvent.click(screen.getAllByRole('radio')[2]!);
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(/Un autre changement a été publié/)).toBeInTheDocument();
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
  });

  it('un rôle qui peut lire seulement : cartes désactivées, aucun envoi', async () => {
    renderWithShell(<AppModeScreen />, { roles: ['PLATFORM_ADMIN'], operatorId: 'op-1' });
    await screen.findByText(/peut consulter ce réglage/);
    for (const r of screen.getAllByRole('radio')) expect(r).toBeDisabled();
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
  });

  it('un autre rôle : accès refusé, aucune requête', async () => {
    renderWithShell(<AppModeScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/n'avez pas accès/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('aucun attribut style', async () => {
    const { container } = renderWithShell(<AppModeScreen />, OPERATOR);
    await screen.findByRole('radio', { name: /^Aucun usage/ });
    expect(container.querySelector('[style]')).toBeNull();
  });
});

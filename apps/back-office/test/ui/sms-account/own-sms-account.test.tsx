jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OwnSmsAccountSection } from '@/features/sms-account/sms-account-section';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] as const };
const account = (over: Record<string, unknown> = {}) => ({
  configured: true,
  sms_mode: 'PLATFORM',
  provider: 'FAKE_A',
  sender_id: 'TERANGA',
  secret_set: true,
  secret_set_at: '2026-12-01T08:00:00Z',
  active: false,
  last_test_at: null,
  last_test_ok: null,
  last_test_failure_code: null,
  updated_at: '2026-12-01T08:00:00Z',
  ...over,
});
const forbidden = () => new ApiFailure({ status: 403, code: 'FORBIDDEN' });
const CLOSED = /La plateforme n'autorise pas l'utilisation de votre propre compte SMS\./;
const HINT = /Réglez le compte par lequel partent vos SMS\./;
const noControl = () => {
  expect(screen.queryByLabelText('Secret du fournisseur')).toBeNull();
  expect(screen.queryByRole('button', { name: /Enregistrer|essai|compte/ })).toBeNull();
};

beforeEach(() => {
  jest.clearAllMocks();
  window.open = jest.fn();
});

describe('compte SMS du prestataire (ADR-434)', () => {
  it('autorisé : son propre compte, et par quel compte partent les SMS', async () => {
    get.mockResolvedValue(account());
    renderWithShell(<OwnSmsAccountSection />, OPERATOR);
    expect(await screen.findByLabelText('Secret du fournisseur')).toHaveValue('');
    expect(get).toHaveBeenCalledWith('getOperatorSmsAccount', { operator_id: DEMO_OPERATOR_ID });
    expect(screen.getByText('Les SMS partent par le compte de la plateforme.')).toBeVisible();
    expect(screen.getByText(HINT)).toBeVisible();
  });

  it('compte actif : « vos SMS » chez le prestataire', async () => {
    get.mockResolvedValue(account({ active: true, sms_mode: 'OWN' }));
    renderWithShell(<OwnSmsAccountSection />, OPERATOR);
    expect(await screen.findByText('Vos SMS partent par ce compte.')).toBeVisible();
  });

  it('fermé : expliqué, ni champ ni bouton, profil non relu', async () => {
    get.mockRejectedValue(forbidden());
    const { onForbidden } = renderWithShell(<OwnSmsAccountSection />, OPERATOR);
    expect(await screen.findByText(CLOSED)).toBeVisible();
    expect(screen.queryByText(/compte de la plateforme/)).toBeNull();
    // Réglage fermé : aucune invitation à régler un compte.
    expect(screen.queryByText(HINT)).toBeNull();
    noControl();
    expect(onForbidden).not.toHaveBeenCalled();
  });

  it('lecture en échec : envoi bloqué (ni essai, ni activation, ni enregistrement)', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }));
    renderWithShell(<OwnSmsAccountSection />, OPERATOR);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeVisible();
    noControl();
  });

  it.each(['Enregistrer', "Envoyer un SMS d'essai", 'Activer le compte'])(
    'retrait pendant que l’écran est ouvert : « %s » refusé, l’écran se ferme',
    async (button) => {
      get.mockResolvedValueOnce(account());
      get.mockRejectedValue(forbidden());
      post.mockRejectedValue(forbidden());
      const user = userEvent.setup();
      renderWithShell(<OwnSmsAccountSection />, OPERATOR);
      await user.click(await screen.findByRole('button', { name: button }));
      expect(await screen.findByText(CLOSED)).toBeVisible();
      await waitFor(noControl);
    },
  );

  it('secret saisi par la plateforme, expéditeur changé : le secret est demandé', async () => {
    get.mockResolvedValue(account());
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/secret', message: 'x' }],
      }),
    );
    const user = userEvent.setup();
    renderWithShell(<OwnSmsAccountSection />, OPERATOR);
    const sender = await screen.findByLabelText('Expéditeur');
    await user.clear(sender);
    await user.type(sender, 'AUTRE');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Saisissez le secret de ce fournisseur.')).toBeVisible();
  });

  it('un autre rôle : rien', () => {
    renderWithShell(<OwnSmsAccountSection />, { roles: ['SUPERVISOR'] });
    expect(get).not.toHaveBeenCalled();
  });
});

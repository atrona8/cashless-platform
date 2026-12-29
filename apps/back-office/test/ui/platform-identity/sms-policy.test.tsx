jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { SmsPolicyCard } from '@/features/platform-identity/sms-policy-card';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PLATFORM = { roles: ['PLATFORM_ADMIN'] as const, operatorId: null };
const CLOSED = { sms_operator_choice: 'PLATFORM_ONLY' };
const OPEN = { sms_operator_choice: 'OPERATOR_CHOICE' };
const reauthDone = () =>
  act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });

beforeEach(() => {
  jest.clearAllMocks();
  window.open = jest.fn();
});

describe('autorisation des comptes SMS des prestataires (ADR-434)', () => {
  it('fermé : un clic autorise ; un double clic n’envoie qu’une fois', async () => {
    get.mockResolvedValue(CLOSED);
    let release!: (v: unknown) => void;
    post.mockImplementation(() => new Promise((r) => (release = r)));
    const user = userEvent.setup();
    renderWithShell(<SmsPolicyCard />, PLATFORM);
    expect(await screen.findByText('Compte de la plateforme seulement')).toBeVisible();
    await user.dblClick(screen.getByRole('button', { name: 'Autoriser les prestataires' }));
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('setPlatformSmsPolicy', {}, OPEN, {
      idempotencyKey: expect.any(String),
    });
    await act(async () => release(OPEN));
    expect(await screen.findByText('Chaque prestataire peut régler son compte')).toBeVisible();
  });

  it('ouvert : le retrait se confirme, avec ses effets ; annuler n’envoie rien', async () => {
    get.mockResolvedValue(OPEN);
    post.mockResolvedValue(CLOSED);
    const user = userEvent.setup();
    renderWithShell(<SmsPolicyCard />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: "Retirer l'autorisation" }));
    expect(screen.getByText(/ne sont pas avertis automatiquement/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(post).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: "Retirer l'autorisation" }));
    await user.click(screen.getByRole('button', { name: 'Retirer et désactiver les comptes' }));
    expect(post).toHaveBeenCalledWith('setPlatformSmsPolicy', {}, CLOSED, {
      idempotencyKey: expect.any(String),
    });
    expect(await screen.findByText('Compte de la plateforme seulement')).toBeVisible();
  });

  it('reconnexion au milieu : la reprise envoie le même choix avec la même clé', async () => {
    get.mockResolvedValue(CLOSED);
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValue(OPEN);
    const user = userEvent.setup();
    renderWithShell(<SmsPolicyCard />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Autoriser les prestataires' }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeVisible();
    await reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
  });

  it('lecture exigeant une connexion récente : invite, aucun bouton, puis relecture', async () => {
    get.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    get.mockResolvedValue(CLOSED);
    const user = userEvent.setup();
    renderWithShell(<SmsPolicyCard />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Se réauthentifier' }));
    expect(screen.queryByRole('button', { name: 'Autoriser les prestataires' })).toBeNull();
    await reauthDone();
    expect(await screen.findByRole('button', { name: 'Autoriser les prestataires' })).toBeVisible();
  });

  it('lecture en échec : ni état ni bouton d’écriture', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }));
    renderWithShell(<SmsPolicyCard />, PLATFORM);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Autoriser|Retirer/ })).toBeNull();
    expect(screen.queryByText('Compte de la plateforme seulement')).toBeNull();
  });

  it('prestataire : rien, aucun appel', () => {
    renderWithShell(<SmsPolicyCard />, { roles: ['OPERATOR_ADMIN'] });
    expect(get).not.toHaveBeenCalled();
  });
});

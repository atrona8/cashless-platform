jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryClient } from '@tanstack/react-query';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { EmailSettingsScreen } from '@/features/operator-preferences/email-settings-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PW = 'Sm7p-secret-9981';
const PW2 = 'Autre-secret-4417';
const settings = (over: Record<string, unknown> = {}) => ({
  from_address: 'noreply@festival.sn',
  display_name: 'Festival',
  smtp_host: 'smtp.exemple.sn',
  smtp_port: 587,
  smtp_username: 'envoi',
  password_set: true,
  password_set_at: '2026-12-01T08:00:00Z',
  last_test: null,
  updated_at: '2026-12-01T08:00:00Z',
  ...over,
});
type Spy = jest.SpyInstance;
let spies: Spy[] = [];
const OPERATOR = { roles: ['OPERATOR_ADMIN'] as const };

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.open = jest.fn();
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
    jest.spyOn(console, m).mockImplementation(() => undefined),
  );
  get.mockImplementation(async () => settings());
});
afterEach(() => spies.forEach((s) => s.mockRestore()));

/** Aucune trace du secret dans l'adresse, les stockages, la console, le cache et le DOM. */
function expectNoTrace(secret: string, queryClient: QueryClient) {
  expect(window.location.href).not.toContain(secret);
  expect(JSON.stringify({ ...localStorage })).not.toContain(secret);
  expect(JSON.stringify({ ...sessionStorage })).not.toContain(secret);
  for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain(secret);
  const cache = queryClient
    .getQueryCache()
    .getAll()
    .map((q) => q.state.data);
  expect(JSON.stringify(cache)).not.toContain(secret);
  expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain(secret);
  expect(document.body.textContent).not.toContain(secret);
}

const password = () => screen.getByLabelText('Mot de passe');

describe('compte d envoi (OPE-11)', () => {
  it('ouverture : réglages lus, mot de passe vide, en écriture seule, onglets E-mails et SMS', async () => {
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    expect(await screen.findByLabelText("Adresse d'expédition")).toHaveValue('noreply@festival.sn');
    expect(get).toHaveBeenCalledWith('getOperatorEmailSettings', {
      operator_id: DEMO_OPERATOR_ID,
    });
    expect(screen.getByLabelText("Serveur d'envoi")).toHaveValue('smtp.exemple.sn');
    expect(screen.getByRole('combobox', { name: 'Port' })).toHaveValue('587');
    const field = password();
    expect(field).toHaveValue('');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByText(/Mot de passe enregistré le 1 déc/)).toBeInTheDocument();
    // ADR-434 (mission AL) : un second onglet, SMS, pour le compte du prestataire ; il n'est lu qu'à son ouverture.
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['E-mails', 'SMS']);
    expect(screen.queryByText(/Versements/)).toBeNull();
    expect(get).not.toHaveBeenCalledWith('getOperatorSmsAccount', expect.anything());
  });

  it('404 EMAIL_SETTINGS_NOT_SET : formulaire vide et message', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'EMAIL_SETTINGS_NOT_SET' }));
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    expect(await screen.findByText("Aucun compte d'envoi réglé.")).toBeInTheDocument();
    expect(screen.getByLabelText("Adresse d'expédition")).toHaveValue('');
    expect(screen.getByText('Aucun mot de passe enregistré.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mot de passe vide : non envoyé, corps exact', async () => {
    post.mockResolvedValue(settings({ smtp_username: 'nouveau' }));
    const user = userEvent.setup();
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    const username = await screen.findByLabelText('Identifiant');
    await user.clear(username);
    await user.type(username, 'nouveau');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Réglages enregistrés.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      'setOperatorEmailSettings',
      { operator_id: DEMO_OPERATOR_ID },
      {
        from_address: 'noreply@festival.sn',
        display_name: 'Festival',
        smtp_host: 'smtp.exemple.sn',
        smtp_port: 587,
        smtp_username: 'nouveau',
      },
      { idempotencyKey: expect.any(String) },
    );
    expect('password' in post.mock.calls[0]![2]).toBe(false);
  });

  it('mot de passe rempli : envoyé une fois, vidé après 200, aucune trace', async () => {
    post.mockResolvedValue(settings());
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await screen.findByLabelText("Adresse d'expédition");
    await user.type(password(), PW);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Réglages enregistrés.')).toBeInTheDocument();
    expect(post.mock.calls[0]![2]).toEqual({
      from_address: 'noreply@festival.sn',
      display_name: 'Festival',
      smtp_host: 'smtp.exemple.sn',
      smtp_port: 587,
      smtp_username: 'envoi',
      password: PW,
    });
    expect(password()).toHaveValue('');
    expectNoTrace(PW, queryClient);
  });

  it('422 : mot de passe vidé, message sans écho, ressaisie demandée, aucune trace', async () => {
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [
          { pointer: '/password', message: `mot de passe ${PW} refusé` },
          { pointer: '/smtp_host', message: 'Nom de serveur invalide.' },
        ],
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await screen.findByLabelText("Adresse d'expédition");
    await user.type(password(), PW);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Nom de serveur invalide.')).toBeVisible();
    expect(screen.getByText(/Le mot de passe doit comporter entre 1 et 256/)).toBeVisible();
    expect(password()).toHaveValue('');
    expectNoTrace(PW, queryClient);
    // Renvoi sans ressaisie : rien ne part sans le mot de passe.
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Saisissez de nouveau le mot de passe/)).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
    // Une nouvelle saisie repart, avec le seul nouveau mot de passe.
    post.mockResolvedValue(settings());
    await user.type(password(), PW2);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await screen.findByText('Réglages enregistrés.');
    expect(post.mock.calls[1]![2]).toMatchObject({ password: PW2 });
    expectNoTrace(PW2, queryClient);
  });

  it('réauthentification : mot de passe vidé, jamais réutilisé à la reprise', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await screen.findByLabelText("Adresse d'expédition");
    await user.type(password(), PW);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeVisible();
    expect(password()).toHaveValue('');
    expectNoTrace(PW, queryClient);
    // Fin de la réauthentification : la reprise ne renvoie rien sans le mot de passe.
    post.mockResolvedValue(settings());
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'bo-reauth-done' },
        }),
      );
    });
    expect(await screen.findByText(/Saisissez de nouveau le mot de passe/)).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('erreur réseau : mot de passe vidé aussi', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await screen.findByLabelText("Adresse d'expédition");
    await user.type(password(), PW);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(password()).toHaveValue(''));
    expectNoTrace(PW, queryClient);
  });

  it('double clic : un seul envoi', async () => {
    let release!: (v: unknown) => void;
    post.mockReturnValue(new Promise((r) => (release = r)));
    const user = userEvent.setup();
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await screen.findByLabelText("Adresse d'expédition");
    await user.dblClick(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(post).toHaveBeenCalledTimes(1);
    await act(async () => release(settings()));
    await screen.findByText('Réglages enregistrés.');
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('rôle autre que prestataire : accès refusé, aucune lecture', () => {
    renderWithShell(<EmailSettingsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('anglais : textes traduits', async () => {
    renderWithShell(<EmailSettingsScreen />, { ...OPERATOR, locale: 'en' });
    expect(await screen.findByLabelText('Sender address')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send a test e-mail' })).toBeInTheDocument();
  });
});

describe("e-mail d'essai (OPE-11)", () => {
  const send = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: "Envoyer un e-mail d'essai" }));
  };

  it('succès : destinataire masqué, appel sans corps, dernier essai mis à jour', async () => {
    post.mockResolvedValue({
      ok: true,
      failure_code: null,
      tested_at: '2026-12-07T09:00:00Z',
      recipient_masked: 'a•••@exemple.sn',
    });
    const user = userEvent.setup();
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    expect(await screen.findByText('Aucun essai pour le moment.')).toBeInTheDocument();
    await send(user);
    expect(await screen.findByText('E-mail envoyé à a•••@exemple.sn.')).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      'sendOperatorTestEmail',
      { operator_id: DEMO_OPERATOR_ID },
      {},
      { idempotencyKey: expect.any(String) },
    );
    expect(screen.getByText(/Dernier essai : 7 déc.*réussi/)).toBeInTheDocument();
  });

  it('un second essai part avec une nouvelle clé d idempotence', async () => {
    post.mockResolvedValue({
      ok: true,
      failure_code: null,
      tested_at: '2026-12-07T09:00:00Z',
      recipient_masked: 'a•••@exemple.sn',
    });
    const user = userEvent.setup();
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await send(user);
    await screen.findByText('E-mail envoyé à a•••@exemple.sn.');
    await send(user);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it.each([
    ['AUTH_FAILED', "Identifiant ou mot de passe refusé par le serveur d'envoi."],
    ['CONNECTION_FAILED', "Connexion impossible au serveur d'envoi."],
    ['TLS_REQUIRED', "Le serveur d'envoi doit accepter une connexion chiffrée (TLS)."],
    ['TIMEOUT', "Le serveur d'envoi n'a pas répondu à temps."],
    ['ADDRESS_REFUSED', "Une adresse a été refusée par le serveur d'envoi."],
  ])('ok:false %s : texte dédié, aucun autre détail', async (code, text) => {
    post.mockResolvedValue({
      ok: false,
      failure_code: code,
      tested_at: '2026-12-07T09:00:00Z',
      recipient_masked: 'a•••@exemple.sn',
      detail: '535 5.7.8 Username and Password not accepted',
    });
    const user = userEvent.setup();
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await send(user);
    expect(await screen.findAllByText(text)).not.toHaveLength(0);
    expect(document.body.textContent).not.toContain('535');
    expect(screen.queryByText(/E-mail envoyé à/)).toBeNull();
  });

  it('dernier essai lu dans les réglages', async () => {
    get.mockImplementation(async () =>
      settings({
        last_test: { tested_at: '2026-12-06T09:00:00Z', ok: false, failure_code: 'TIMEOUT' },
      }),
    );
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    expect(
      await screen.findByText(/Dernier essai : 6 déc.*échec \(Le serveur d'envoi n'a pas répondu/),
    ).toBeInTheDocument();
  });

  it.each([
    [
      409,
      'SMTP_PASSWORD_MISSING',
      "Aucun mot de passe enregistré : saisissez-le et enregistrez avant l'essai.",
    ],
    [409, 'EMAIL_SETTINGS_NOT_SET', "Enregistrez d'abord un compte d'envoi."],
    [409, 'RECIPIENT_MISSING', "Votre compte n'a pas d'adresse e-mail pour recevoir l'essai."],
    [
      422,
      'SMTP_HOST_NOT_ALLOWED',
      "Ce serveur d'envoi n'est pas autorisé (adresse privée ou réservée).",
    ],
    [429, 'RATE_LIMITED', 'Trop de requêtes, réessayez dans 30 s.'],
  ])('refus %i %s : message dédié', async (status, code, text) => {
    post.mockRejectedValue(
      new ApiFailure({ status, code, retryAfterSeconds: status === 429 ? 30 : undefined }),
    );
    const user = userEvent.setup();
    renderWithShell(<EmailSettingsScreen />, OPERATOR);
    await send(user);
    expect(await screen.findByText(text)).toBeVisible();
  });
});

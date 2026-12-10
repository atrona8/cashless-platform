jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryClient } from '@tanstack/react-query';
import { parse } from 'yaml';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { SmsAccountSection } from '@/features/sms-account/sms-account-section';
import { SMS_PROVIDERS } from '@/features/sms-account/sms-account-form';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OP = '55555555-5555-4555-8555-555555555555';
const SECRET = 'cle-fournisseur-9981-xyz';
const SECRET2 = 'autre-cle-4417-abc';
const PLATFORM = { roles: ['PLATFORM_ADMIN'] as const, operatorId: null };
const account = (over: Record<string, unknown> = {}) => ({
  configured: true,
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
type Spy = jest.SpyInstance;
let spies: Spy[] = [];
let current = account();

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.open = jest.fn();
  current = account();
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
    jest.spyOn(console, m).mockImplementation(() => undefined),
  );
  get.mockImplementation(async (op: string) => {
    if (op === 'listOperators')
      return {
        data: [{ operator_id: OP, legal_name: 'Teranga Cashless' }],
        has_more: false,
        next_cursor: null,
      };
    return current;
  });
});
afterEach(() => spies.forEach((s) => s.mockRestore()));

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

async function openOperator(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await user.click(await screen.findByRole('option', { name: /Teranga/ }));
  await screen.findByLabelText('Secret du fournisseur');
}
const secretField = () => screen.getByLabelText('Secret du fournisseur');

describe('compte SMS (PLT-09)', () => {
  it('la liste des fournisseurs suit le contrat', () => {
    const spec = parse(
      readFileSync(resolve(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
    ) as { components: { schemas: { SmsProvider: { enum: string[] } } } };
    expect([...SMS_PROVIDERS]).toEqual(spec.components.schemas.SmsProvider.enum);
  });

  it('un autre rôle : rien à l écran, aucun appel', () => {
    renderWithShell(<SmsAccountSection />, { roles: ['OPERATOR_ADMIN'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByText("Compte SMS d'un prestataire")).toBeNull();
  });

  it('choix du prestataire : état, secret vide en écriture seule, aucun attribut style', async () => {
    const user = userEvent.setup();
    const r = renderWithShell(<SmsAccountSection />, PLATFORM);
    expect(await screen.findByText(/Choisissez un prestataire/)).toBeVisible();
    await openOperator(user);
    expect(get).toHaveBeenCalledWith('getOperatorSmsAccount', { operator_id: OP });
    expect(screen.getByText('Inactif')).toBeVisible();
    expect(screen.getByLabelText('Expéditeur')).toHaveValue('TERANGA');
    expect(screen.getByRole('combobox', { name: 'Fournisseur' })).toHaveValue(
      'Fournisseur de démonstration A',
    );
    const f = secretField();
    expect(f).toHaveValue('');
    expect(f).toHaveAttribute('type', 'password');
    expect(f).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByText(/Secret enregistré le 1 déc/)).toBeVisible();
    expect(screen.getByText("Aucun essai pour l'instant.")).toBeVisible();
    expect(r.container.querySelector('[style]')).toBeNull();
  });

  it('non réglé : « Non réglé », activation impossible', async () => {
    current = account({
      configured: false,
      provider: null,
      sender_id: null,
      secret_set: false,
      secret_set_at: null,
      updated_at: null,
    });
    const user = userEvent.setup();
    renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    expect(screen.getByText('Non réglé')).toBeVisible();
    expect(screen.getByText('Aucun secret enregistré')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Activer le compte' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  });

  it('expéditeur : la saisie reste telle quelle, les espaces de bord sont retirés à l’envoi', async () => {
    post.mockImplementation(async () => (current = account()));
    const user = userEvent.setup();
    renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    const sender = screen.getByLabelText('Expéditeur');
    await user.clear(sender);
    await user.type(sender, 'XA AM');
    expect(sender).toHaveValue('XA AM'); // plus de trim à chaque frappe
    await user.type(sender, ' ');
    expect(sender).toHaveValue('XA AM ');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toMatchObject({ sender_id: 'XA AM' });
    await user.clear(sender);
    await user.type(sender, '   ');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  });

  it('secret vide : non envoyé ; rempli : envoyé une fois, vidé, aucune trace', async () => {
    post.mockImplementation(
      async () => (current = account({ updated_at: '2026-12-10T08:00:00Z' })),
    );
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    const sender = screen.getByLabelText('Expéditeur');
    await user.clear(sender);
    await user.type(sender, 'XAAMGA');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Compte SMS enregistré.')).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      'setOperatorSmsAccount',
      { operator_id: OP },
      { provider: 'FAKE_A', sender_id: 'XAAMGA' },
      { idempotencyKey: expect.any(String) },
    );
    expect('secret' in post.mock.calls[0]![2]).toBe(false);
    post.mockClear();
    await user.type(secretField(), SECRET);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({
      provider: 'FAKE_A',
      sender_id: 'TERANGA',
      secret: SECRET,
    });
    await waitFor(() => expect(secretField()).toHaveValue(''));
    expectNoTrace(SECRET, queryClient);
  });

  it('422 : secret vidé, message sans écho, ressaisie demandée', async () => {
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/secret', message: `secret ${SECRET} refusé` }],
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    await user.type(secretField(), SECRET);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Le secret est invalide.')).toBeVisible();
    expect(secretField()).toHaveValue('');
    expectNoTrace(SECRET, queryClient);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Ressaisissez le secret/)).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
    post.mockResolvedValue(account());
    await user.type(secretField(), SECRET2);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![2]).toMatchObject({ secret: SECRET2 });
    expectNoTrace(SECRET2, queryClient);
  });

  it('réauthentification : secret vidé, jamais réutilisé à la reprise', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    await user.type(secretField(), SECRET);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeVisible();
    expect(secretField()).toHaveValue('');
    expectNoTrace(SECRET, queryClient);
    post.mockResolvedValue(account());
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'bo-reauth-done' },
        }),
      );
    });
    expect(await screen.findByText(/Ressaisissez le secret/)).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('essai : appel sans corps, numéro masqué, compte relu', async () => {
    post.mockResolvedValue({
      ok: true,
      failure_code: null,
      tested_at: '2026-12-10T08:00:00Z',
      recipient_masked: '+221•••••••12',
    });
    const user = userEvent.setup();
    renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    current = account({ last_test_at: '2026-12-10T08:00:00Z', last_test_ok: true });
    await user.click(screen.getByRole('button', { name: "Envoyer un SMS d'essai" }));
    expect(await screen.findByText("SMS d'essai envoyé au +221•••••••12.")).toBeVisible();
    expect(post).toHaveBeenCalledWith('testOperatorSmsAccount', { operator_id: OP }, undefined, {
      idempotencyKey: expect.any(String),
    });
    expect(await screen.findByText(/Dernier essai : .*réussi/)).toBeVisible();
  });

  it('essai échoué (200, ok faux) : cause expliquée', async () => {
    post.mockResolvedValue({
      ok: false,
      failure_code: 'AUTH_FAILED',
      tested_at: '2026-12-10T08:00:00Z',
      recipient_masked: '+221•••••••12',
    });
    const user = userEvent.setup();
    renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    await user.click(screen.getByRole('button', { name: "Envoyer un SMS d'essai" }));
    expect(await screen.findByText('identifiants refusés par le fournisseur')).toBeVisible();
  });

  it.each([
    [409, 'SMS_SECRET_MISSING', /Aucun secret n'est enregistré/],
    [429, 'RATE_LIMITED', /Trop de requêtes/],
    [409, 'RECIPIENT_MISSING', /Aucun destinataire/],
  ])('essai refusé %s %s : message expliqué', async (status, code, text) => {
    post.mockRejectedValue(new ApiFailure({ status, code, retryAfterSeconds: 30 }));
    const user = userEvent.setup();
    renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    await user.click(screen.getByRole('button', { name: "Envoyer un SMS d'essai" }));
    expect(await screen.findByText(text)).toBeVisible();
  });

  it('activation : corps {active:true}, état mis à jour ; refus SMS_ACCOUNT_NOT_TESTED expliqué', async () => {
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'SMS_ACCOUNT_NOT_TESTED' }));
    const user = userEvent.setup();
    renderWithShell(<SmsAccountSection />, PLATFORM);
    await openOperator(user);
    await user.click(screen.getByRole('button', { name: 'Activer le compte' }));
    expect(await screen.findByText(/n'a pas été testé avec succès/)).toBeVisible();
    post.mockResolvedValue(account({ active: true }));
    await user.click(screen.getByRole('button', { name: 'Activer le compte' }));
    expect(await screen.findByText('Actif')).toBeVisible();
    expect(post).toHaveBeenLastCalledWith(
      'setOperatorSmsAccountState',
      { operator_id: OP },
      { active: true },
      { idempotencyKey: expect.any(String) },
    );
    post.mockResolvedValue(account({ active: false, updated_at: '2026-12-11T08:00:00Z' }));
    await user.click(await screen.findByRole('button', { name: 'Désactiver le compte' }));
    expect(post).toHaveBeenLastCalledWith(
      'setOperatorSmsAccountState',
      { operator_id: OP },
      { active: false },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Inactif')).toBeVisible();
  });

  it('lecture en erreur : bandeau', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listOperators')
        return { data: [{ operator_id: OP, legal_name: 'Teranga Cashless' }], has_more: false };
      throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
    });
    const user = userEvent.setup();
    renderWithShell(<SmsAccountSection />, PLATFORM);
    await user.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
    await user.click(await screen.findByRole('option', { name: /Teranga/ }));
    expect(await screen.findByText('Cet élément est introuvable.')).toBeVisible();
  });
});

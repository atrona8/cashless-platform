jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { EventSettings } from '@/features/event-settings/event-settings';
import { ORGANIZER_KEYS } from '@/features/event-settings/diff';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT_ID = '55555555-5555-4555-8555-555555555555';
const APPROVAL_ID = '77777777-7777-4777-8777-777777777777';
const JUR = '99999999-9999-4999-8999-999999999999';

const baseEvent = {
  event_id: EVENT_ID,
  name: 'Fête du fleuve',
  status: 'DRAFT',
  starts_at: '2026-07-01T10:00:00Z',
  ends_at: null,
  jurisdiction_id: JUR,
  contract_id: null,
  funds_holder: 'ORGANIZER',
  funds_holder_party_id: null,
  identity_mode: 'ANONYMOUS_ALLOWED',
  activation_modes: ['DESK'],
  lost_media_policy: 'END_OF_LIFE',
  deposit_cash_return_single_max: 10000,
  reversal_window_minutes: 5,
  heartbeat_seconds: 60,
  sync_deadline_hours: 48,
  tap_replay_window_seconds: 30,
  card_topup_daily_max_per_card: 100000,
  card_alert_cards_per_wallet: 5,
};
const cfgEntry = (value: unknown) => ({
  value,
  level: 'EVENT',
  version: 1,
  config_version_id: null,
  provisional: false,
});
const resolved = {
  identity_mode: cfgEntry('ANONYMOUS_ALLOWED'),
  activation_modes: cfgEntry(['DESK']),
  lost_media_policy: cfgEntry('END_OF_LIFE'),
  deposit_cash_return_single_max: cfgEntry(10000),
  reversal_window_minutes: cfgEntry(5),
  heartbeat_seconds: cfgEntry(60),
  sync_deadline_hours: cfgEntry(48),
  tap_replay_window_seconds: cfgEntry(30),
  card_topup_daily_max_per_card: cfgEntry(100000),
  card_alert_cards_per_wallet: cfgEntry(5),
};

const SAVE = 'Enregistrer les modifications';
const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
  jest.spyOn(console, m).mockImplementation(() => undefined),
);
afterAll(() => consoleSpies.forEach((s) => s.mockRestore()));

function setup(status = 'DRAFT') {
  get.mockImplementation((op: string) =>
    Promise.resolve(op === 'getEvent' ? { ...baseEvent, status } : resolved),
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  setup();
});

async function open(opts?: Parameters<typeof renderWithShell>[1]) {
  const r = renderWithShell(<EventSettings eventId={EVENT_ID} />, opts);
  await screen.findByRole('tablist');
  return r;
}
const tab = (name: string) => userEvent.click(screen.getByRole('tab', { name }));
const body = (i = 0) => post.mock.calls[i][2] as Record<string, unknown>;

/** Aucun corps ne mêle des rôles, ne porte `status`, ni une clé du prestataire. */
function bodiesAreOrganizerOnly() {
  const allowed = new Set<string>(ORGANIZER_KEYS);
  for (const c of post.mock.calls) {
    const keys = Object.keys(c[2] as object);
    expect(keys).not.toContain('status');
    expect(keys.every((k) => allowed.has(k))).toBe(true);
  }
}

describe('corps limité aux champs changés, un test par onglet', () => {
  it('général : le nom seul', async () => {
    post.mockResolvedValue(baseEvent);
    await open();
    const name = screen.getByLabelText('Nom');
    await userEvent.clear(name);
    await userEvent.type(name, 'Nouveau nom');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('updateEvent');
    expect(body()).toEqual({ name: 'Nouveau nom' });
    bodiesAreOrganizerOnly();
  });

  it('identité et bracelets : la politique seule', async () => {
    post.mockResolvedValue(baseEvent);
    await open();
    await tab('Identité et bracelets');
    await userEvent.selectOptions(screen.getByLabelText(/bracelets perdus/), 'REACTIVATE');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(body()).toEqual({ lost_media_policy: 'REACTIVATE' });
  });

  it('argent : la fenêtre d’annulation seule, en nombre', async () => {
    post.mockResolvedValue(baseEvent);
    await open();
    await tab('Argent');
    const f = screen.getByLabelText(/Fenêtre d'annulation/);
    await userEvent.clear(f);
    await userEvent.type(f, '12');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(body()).toEqual({ reversal_window_minutes: 12 });
  });

  it('synchronisation : tout en lecture seule, rien à envoyer', async () => {
    await open();
    await tab('Synchronisation et terminaux');
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.getByTestId('ro-heartbeat_seconds')).toHaveTextContent('60');
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
  });

  it('app festivalier : identité et modes, le reste en lecture seule', async () => {
    post.mockResolvedValue(baseEvent);
    await open();
    await tab('App festivalier');
    await userEvent.selectOptions(screen.getByLabelText("Mode d'identité"), 'ACCOUNT_REQUIRED');
    await userEvent.click(screen.getByLabelText("Depuis l'app"));
    expect(screen.getByTestId('ro-card_alert_cards_per_wallet')).toHaveTextContent('5');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(body()).toEqual({
      identity_mode: 'ACCOUNT_REQUIRED',
      activation_modes: ['DESK', 'SELF_APP'],
    });
    bodiesAreOrganizerOnly();
  });

  it('rien de modifié : bouton désactivé, aucun appel', async () => {
    await open();
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('issues du contrat', () => {
  async function edit(value = 'Autre nom') {
    const name = screen.getByLabelText('Nom');
    await userEvent.clear(name);
    await userEvent.type(name, value);
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
  }

  it('200 (DRAFT) : valeurs relues', async () => {
    post.mockResolvedValue({ ...baseEvent, name: 'Autre nom' });
    await open();
    const before = get.mock.calls.length;
    await edit();
    expect(await screen.findByText(/Réglages enregistrés/)).toBeInTheDocument();
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
  });

  it('202 (LIVE) : bandeau, lien, valeur non appliquée', async () => {
    setup('LIVE');
    post.mockResolvedValue({ approval_request_id: APPROVAL_ID, status: 'PENDING' });
    await open();
    await tab('Argent');
    expect(screen.queryByLabelText('Détenteur des fonds')).not.toBeInTheDocument();
    await tab('Général');
    await edit();
    const link = await screen.findByRole('link', { name: 'Voir la demande' });
    expect(link).toHaveAttribute('href', `/fr/approvals/${APPROVAL_ID}`);
    expect(screen.getByText(/en attente d'une seconde personne/)).toBeInTheDocument();
    expect(screen.queryByText(/Réglages enregistrés/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Nom')).toHaveValue('Fête du fleuve');
  });

  it('409 (CLOSING) : message, rechargement, formulaire en lecture seule', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await open();
    await edit();
    expect(await screen.findByText(/Rechargez la page/)).toBeInTheDocument();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    const before = get.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Recharger' }));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
  });

  it('statut CLOSING : lecture seule dès l’ouverture', async () => {
    setup('CLOSING');
    await open();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.getByText(/en clôture ou clôturé|clôturé ou en clôture/)).toBeInTheDocument();
  });

  it('422 hors bornes : sous le champ, saisie conservée', async () => {
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        violations: [
          { field: 'reversal_window_minutes', rule: 'MAX', requested: 90, limit: 60, source: 'x' },
        ],
      }),
    );
    await open();
    await tab('Argent');
    const f = screen.getByLabelText(/Fenêtre d'annulation/);
    await userEvent.clear(f);
    await userEvent.type(f, '90');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(/Valeur refusée \(MAX\), limite : 60/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Fenêtre d'annulation/)).toHaveValue('90');
  });

  it('403 clé d’un autre rôle : message dédié, saisie conservée', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await open();
    await edit('Garde moi');
    expect(await screen.findByText(/réservé à un autre rôle/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nom')).toHaveValue('Garde moi');
  });

  it('400 : message par code, et le corps ne contient jamais status', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 400, code: 'BAD_REQUEST' }));
    await open();
    await edit();
    await screen.findByRole('alert');
    expect(Object.keys(body())).not.toContain('status');
    bodiesAreOrganizerOnly();
  });

  it('réauthentification : invite, puis envoi avec la même clé', async () => {
    const openWin = jest.spyOn(window, 'open').mockReturnValue(null);
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce(baseEvent);
    await open();
    await edit();
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
    await screen.findByText(/Réglages enregistrés/);
    expect(post.mock.calls[1][3].idempotencyKey).toBe(post.mock.calls[0][3].idempotencyKey);
    expect(body(1)).toEqual(body(0));
    openWin.mockRestore();
  });

  it('saisie invalide : aucun appel', async () => {
    await open();
    await tab('Argent');
    const f = screen.getByLabelText(/Fenêtre d'annulation/);
    await userEvent.clear(f);
    await userEvent.type(f, 'abc');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(/nombre entier/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('clé d’idempotence et refus', () => {
  const keyOf = (i: number) => post.mock.calls[i][3].idempotencyKey as string;
  async function type(value: string) {
    const name = screen.getByLabelText('Nom');
    await userEvent.clear(name);
    await userEvent.type(name, value);
  }
  const send = () => userEvent.click(screen.getByRole('button', { name: SAVE }));

  it('après un 422, la saisie corrigée part avec une clé différente ; message et saisie gardés', async () => {
    post
      .mockRejectedValueOnce(
        new ApiFailure({
          status: 422,
          code: 'VALIDATION_FAILED',
          fieldErrors: [{ pointer: '/name', message: 'Nom refusé' }],
        }),
      )
      .mockResolvedValueOnce(baseEvent);
    await open();
    await type('Mauvais');
    await send();
    expect(await screen.findByText('Nom refusé')).toBeInTheDocument();
    expect(screen.getByLabelText('Nom')).toHaveValue('Mauvais');
    await type('Bon nom');
    await send();
    await screen.findByText(/Réglages enregistrés/);
    expect(keyOf(1)).not.toBe(keyOf(0));
    expect(body(1)).toEqual({ name: 'Bon nom' });
  });

  it.each([
    ['5xx', new ApiFailure({ status: 503, code: 'UNAVAILABLE' })],
    ['réseau', new ApiFailure({ status: 0, code: 'NETWORK_ERROR' })],
  ])('après %s, le renvoi garde la même clé', async (_n, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(baseEvent);
    await open();
    await type('Autre');
    await send();
    await screen.findByRole('alert');
    await send();
    await screen.findByText(/Réglages enregistrés/);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('409 IDEMPOTENCY_KEY_REUSED : ne verrouille pas, message par code', async () => {
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'IDEMPOTENCY_KEY_REUSED' }));
    await open();
    await type('Autre');
    await send();
    await screen.findByRole('alert');
    expect(screen.queryByText(/L'événement a changé d'état/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Nom')).toBeEnabled();
  });

  it('valeur relue absente : option vide, jamais la première option', async () => {
    resolved_without('identity_mode');
    await open();
    await tab('App festivalier');
    const select = screen.getByLabelText("Mode d'identité") as HTMLSelectElement;
    expect(select.value).toBe('');
    expect(select.selectedOptions[0]).toHaveTextContent('—');
  });
});

function resolved_without(key: string) {
  const { [key]: _omit, ...rest } = resolved as Record<string, unknown>;
  const { [key]: _o2, ...ev } = baseEvent as Record<string, unknown>;
  get.mockImplementation((op: string) => Promise.resolve(op === 'getEvent' ? ev : rest));
}

describe('droits, langue, CSP', () => {
  it('un autre rôle : accès refusé, aucune requête', async () => {
    // Le prestataire a désormais accès (WP11, OPE-07, `operator.test.tsx`) : un rôle sans réglage de l'événement.
    renderWithShell(<EventSettings eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/n'avez pas accès/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('textes en anglais', async () => {
    renderWithShell(<EventSettings eventId={EVENT_ID} />, { locale: 'en' });
    await screen.findByRole('tab', { name: 'Festival-goer app' });
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
    expect(screen.getByText('Event settings')).toBeInTheDocument();
  });

  it('aucun attribut style', async () => {
    const { container } = await open();
    for (const n of ['Argent', 'App festivalier', 'Synchronisation et terminaux']) await tab(n);
    expect(container.querySelector('[style]')).toBeNull();
  });
});

describe('références nommées (UX-056)', () => {
  it('la législation se lit et se choisit par pays et version, sans identifiant', async () => {
    const profile = (profile_id: string, version: number) => ({
      profile_id,
      country_code: 'SN',
      version,
      valid_from: '2026-01-01T00:00:00Z',
    });
    const OTHER = '99999999-9999-4999-8999-888888888888';
    get.mockImplementation((op: string) => {
      if (op === 'getEvent') return Promise.resolve(baseEvent);
      if (op === 'listJurisdictionProfiles')
        return Promise.resolve({ data: [profile(JUR, 1), profile(OTHER, 2)] });
      return Promise.resolve(op === 'getResolvedEventConfig' ? resolved : { data: [] });
    });
    post.mockResolvedValue(baseEvent);
    await open();
    const field = await screen.findByRole('combobox', { name: /législation/i });
    expect(field).toHaveValue('Sénégal · version 1 · depuis le 1 janvier 2026');
    expect(screen.queryByDisplayValue(JUR)).toBeNull();
    await userEvent.click(field);
    await userEvent.click(await screen.findByRole('option', { name: /version 2/ }));
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(body()).toEqual({ jurisdiction_id: OTHER });
  });
});

describe('refus du serveur sans champ désigné (ADR-441, précision 8)', () => {
  const OTHER = '99999999-9999-4999-8999-888888888888';
  const TWO_ROLES = /Les réglages de deux rôles ne se modifient pas ensemble/;
  const PROFILE = /plafond du portefeuille anonyme.*frais d'activation et la caution/;
  const refusal = (violations: ApiFailure['violations'] = []) =>
    new ApiFailure({ status: 422, code: 'VALIDATION_FAILED', violations });

  async function changeProfile() {
    const profile = (profile_id: string, version: number) => ({
      profile_id,
      country_code: 'SN',
      version,
      valid_from: '2026-01-01T00:00:00Z',
    });
    get.mockImplementation((op: string) => {
      if (op === 'getEvent') return Promise.resolve(baseEvent);
      if (op === 'listJurisdictionProfiles')
        return Promise.resolve({ data: [profile(JUR, 1), profile(OTHER, 2)] });
      return Promise.resolve(op === 'getResolvedEventConfig' ? resolved : { data: [] });
    });
    await open();
    await userEvent.click(await screen.findByRole('combobox', { name: /législation/i }));
    await userEvent.click(await screen.findByRole('option', { name: /version 2/ }));
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
  }

  it('profil changé et refusé : le plafond, les frais et la caution sont cités', async () => {
    post.mockRejectedValue(refusal());
    await changeProfile();
    expect(await screen.findByText(PROFILE)).toBeInTheDocument();
    expect(screen.queryByText(TWO_ROLES)).toBeNull();
    expect(body()).toEqual({ jurisdiction_id: OTHER });
  });

  it('deux rôles mêlés (violation du serveur) : message « deux rôles »', async () => {
    post.mockRejectedValue(
      refusal([
        {
          field: 'jurisdiction_id, heartbeat_seconds',
          rule: 'catalog.mixed_roles',
          requested: ['jurisdiction_id', 'heartbeat_seconds'],
          limit: 'OPERATOR_ADMIN, ORGANIZER_ADMIN',
          source: 'catalogue',
        },
      ]),
    );
    await changeProfile();
    expect(await screen.findByText(TWO_ROLES)).toBeInTheDocument();
    expect(screen.queryByText(PROFILE)).toBeNull();
  });

  it('autre refus, profil inchangé : ni « deux rôles » ni le plafond', async () => {
    post.mockRejectedValue(refusal());
    await open();
    const name = screen.getByLabelText('Nom');
    await userEvent.clear(name);
    await userEvent.type(name, 'Autre');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText(TWO_ROLES)).toBeNull();
    expect(screen.queryByText(PROFILE)).toBeNull();
  });
});

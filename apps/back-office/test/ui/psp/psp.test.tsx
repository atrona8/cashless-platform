jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PspDetail } from '@/features/psp/psp-detail';
import { PspHome } from '@/features/psp/psp-home';
import { PspList } from '@/features/psp/psp-list';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ORG = '00000000-0000-4000-8000-0000000000aa';
const CFG = '00000000-0000-4000-8000-000000000001';
const HOLDER = '00000000-0000-4000-8000-0000000000bb';
const SECRET = 'psp/00000000-0000-4000-8000-0000000000cc/wave-key';
const APPROVAL = '00000000-0000-4000-8000-0000000000dd';
const cfg = (status: string, extra: object = {}) => ({
  psp_config_id: CFG,
  organizer_id: ORG,
  method: 'WAVE',
  provider: 'WAVE',
  holder_party_id: HOLDER,
  secret_ref: SECRET,
  compliance_ref: null,
  status,
  is_default: true,
  valid_from: '2026-12-01T10:00:00Z',
  valid_until: null,
  version: 3,
  created_by: '00000000-0000-4000-8000-0000000000ee',
  approved_by: null,
  created_at: '2026-12-01T09:00:00Z',
  ...extra,
});
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const ORGANIZER = { roles: ['ORGANIZER_ADMIN'] } as const;
const NETWORK = () => new ApiFailure({ status: 0, code: 'NETWORK_ERROR' });
const reauthDone = () =>
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });
const actionButtons = () => screen.queryAllByRole('button');
const detailReads = () => get.mock.calls.filter((c) => c[0] === 'getPspConfiguration').length;
const btn = (name: RegExp | string) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

async function openDetail(status: string, opts: Parameters<typeof renderWithShell>[1] = OPERATOR) {
  get.mockResolvedValue(cfg(status));
  const r = renderWithShell(<PspDetail pspConfigId={CFG} />, opts);
  await screen.findByRole('heading', { name: /Prestataire de paiement|Payment provider/ });
  return r;
}

describe('liste', () => {
  it('libellé : organisateur abrégé, identifiant complet en title', async () => {
    get.mockResolvedValue({ data: [], has_more: false });
    renderWithShell(<PspList organizerId={ORG} />, OPERATOR);
    await screen.findByText('Aucune configuration PSP.');
    expect(screen.getByTitle(ORG)).toHaveTextContent('00000000');
  });

  it('organisateurs puis configurations filtrées par organisateur', async () => {
    get.mockResolvedValue({
      data: [{ organizer_id: ORG, legal_name: 'Festival SA', country_code: 'SN' }],
      has_more: false,
    });
    const home = renderWithShell(<PspHome />, OPERATOR);
    const link = await screen.findByRole('link', { name: 'Festival SA' });
    expect(link).toHaveAttribute('href', `/fr/psp/${ORG}`);
    expect(get).toHaveBeenCalledWith(
      'listOrganizers',
      expect.objectContaining({ operator_id: expect.any(String) }),
    );
    home.unmount();

    get.mockResolvedValue({
      data: [cfg('DRAFT'), cfg('SUSPENDED', { psp_config_id: 'x2' })],
      has_more: false,
    });
    renderWithShell(<PspList organizerId={ORG} />, OPERATOR);
    expect(await screen.findByText('Brouillon')).toBeInTheDocument();
    expect(screen.getByText('Suspendue')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listPspConfigurations',
      expect.objectContaining({ organizer_id: ORG }),
    );
    expect(screen.getAllByRole('link', { name: 'Wave' })[0]).toHaveAttribute(
      'href',
      `/fr/psp/config/${CFG}`,
    );
  });
});

describe('distinction et remplacement', () => {
  it('liste : titulaire, auteur, création, fin de validité et identifiant court', async () => {
    get.mockResolvedValue({ data: [cfg('ACTIVE')], has_more: false });
    renderWithShell(<PspList organizerId={ORG} />, OPERATOR);
    for (const h of ['Titulaire', 'Créée par', 'Créée le', "Valide jusqu'au", 'Identifiant'])
      await screen.findByRole('columnheader', { name: h });
    expect(screen.getByTitle(CFG)).toHaveTextContent('00000000');
  });

  it('fiche : encart de remplacement, lien pré-rempli sans identifiant', async () => {
    const r = await openDetail('ACTIVE');
    expect(screen.getByText('Changer cette configuration')).toBeInTheDocument();
    const href = screen
      .getByRole('link', { name: /Créer la nouvelle configuration/ })
      .getAttribute('href')!;
    expect(href).toContain(`/fr/psp/${ORG}?`);
    expect(href).toContain('method=WAVE');
    expect(href).toContain(`holder=${HOLDER}`);
    expect(href).not.toContain('secret');
    r.unmount();
  });

  it('création pré-remplie par la fiche : méthode, fournisseur, titulaire ; secret vide', async () => {
    const nav = jest.requireActual('../support/navigation').navigationSpies;
    nav.search = `method=CARD&provider=STRIPE&holder=${HOLDER}`;
    get.mockResolvedValue({ data: [], has_more: false });
    renderWithShell(<PspList organizerId={ORG} />, OPERATOR);
    expect(await screen.findByLabelText('Moyen de paiement')).toHaveValue('CARD');
    expect(screen.getByLabelText('Fournisseur')).toHaveValue('STRIPE');
    expect(screen.getByLabelText(/Titulaire des fonds/)).toHaveValue(HOLDER);
    expect(screen.getByLabelText('Clé secrète Stripe')).toHaveValue('');
    expect(screen.queryByLabelText('Référence du secret')).not.toBeInTheDocument();
    nav.search = '';
  });
});

describe('fiche', () => {
  it('libellé user : créé par abrégé, identifiant complet en title', async () => {
    const op = await openDetail('ACTIVE');
    expect(screen.getByTitle('00000000-0000-4000-8000-0000000000ee')).toHaveTextContent('00000000');
    op.unmount();
  });

  it('référence affichée (« Secret enregistré dans le coffre ») pour OPERATOR_ADMIN, absent sans message pour ORGANIZER_ADMIN', async () => {
    const op = await openDetail('ACTIVE');
    expect(screen.getByText('Secret enregistré dans le coffre')).toBeInTheDocument();
    expect(screen.getByText('wave-key')).toBeInTheDocument();
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument(); // chemin complet jamais affiché
    op.unmount();
    get.mockResolvedValue(cfg('ACTIVE', { secret_ref: null }));
    renderWithShell(<PspDetail pspConfigId={CFG} />, ORGANIZER);
    await screen.findByText('Version');
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument();
    expect(screen.queryByText(/Secret enregistré dans le coffre/)).not.toBeInTheDocument();
    expect(screen.queryByText(/masqué/i)).not.toBeInTheDocument();
    expect(actionButtons()).toHaveLength(0);
  });

  it('un bouton par statut, aucun pour un statut inconnu', async () => {
    for (const [status, label] of [
      ['DRAFT', "Demander l'activation"],
      ['SUSPENDED', 'Demander la réactivation'],
      ['ACTIVE', 'Demander la suspension'],
    ] as const) {
      const r = await openDetail(status);
      expect(actionButtons().map((b) => b.textContent)).toEqual([label]);
      r.unmount();
    }
    await openDetail('WEIRD');
    expect(actionButtons()).toHaveLength(0);
  });

  it('404 : élément introuvable', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<PspDetail pspConfigId={CFG} />, OPERATOR);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
  });
});

describe('demande de changement', () => {
  it('activation : référence vide bloquée, corps exact, 202 = lien, statut inchangé', async () => {
    const user = userEvent.setup();
    await openDetail('DRAFT');
    await user.click(btn("Demander l'activation"));
    const send = btn("Envoyer la demande d'activation");
    await user.click(send);
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText('Ce champ est obligatoire.')).toBeVisible();
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    await user.type(
      screen.getByLabelText('Référence de conformité (obligatoire)'),
      'KYB-2026-0142',
    );
    await user.click(send);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'requestPspConfigurationChange',
      { psp_config_id: CFG },
      { status: 'ACTIVE', compliance_ref: 'KYB-2026-0142' },
      { idempotencyKey: expect.any(String) },
    );
    const link = await screen.findByRole('link', { name: 'Voir la demande' });
    expect(link).toHaveAttribute('href', `/fr/approvals/${APPROVAL}`);
    expect(screen.getByText('Brouillon')).toBeInTheDocument();
    expect(screen.queryByText('Active')).not.toBeInTheDocument();
    expect(detailReads()).toBe(1);
  });

  it('référence de 201 caractères : aucun appel', async () => {
    const user = userEvent.setup();
    await openDetail('DRAFT');
    await user.click(btn("Demander l'activation"));
    const field = screen.getByLabelText('Référence de conformité (obligatoire)');
    // Le champ plafonne à 200 ; on force 201 pour prouver le contrôle de `run`.
    field.removeAttribute('maxlength');
    await user.click(field);
    await user.paste('x'.repeat(201));
    await user.click(btn("Envoyer la demande d'activation"));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText(/La demande est invalide/)).toBeVisible();
  });

  it('suspension : dialogue destructeur, aucun champ, compliance_ref absent du corps', async () => {
    const user = userEvent.setup();
    await openDetail('ACTIVE');
    await user.click(btn('Demander la suspension'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    const confirm = btn('Envoyer la demande de suspension');
    expect(confirm.className).toMatch(/red|destructive/);
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    await user.click(confirm);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0]![2];
    expect(body).toEqual({ status: 'SUSPENDED' });
    expect('compliance_ref' in body).toBe(false);
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('réactivation : ACTIVE avec référence', async () => {
    const user = userEvent.setup();
    await openDetail('SUSPENDED');
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    await user.click(btn('Demander la réactivation'));
    await user.type(screen.getByLabelText('Référence de conformité (obligatoire)'), 'REF-1');
    await user.click(btn('Envoyer la demande de réactivation'));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        'requestPspConfigurationChange',
        { psp_config_id: CFG },
        { status: 'ACTIVE', compliance_ref: 'REF-1' },
        expect.any(Object),
      ),
    );
  });

  it('409 recharge la fiche et montre le statut réel', async () => {
    const user = userEvent.setup();
    await openDetail('DRAFT');
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    get.mockResolvedValue(cfg('ACTIVE'));
    await user.click(btn("Demander l'activation"));
    await user.type(screen.getByLabelText('Référence de conformité (obligatoire)'), 'REF-1');
    await user.click(btn("Envoyer la demande d'activation"));
    expect(await screen.findByText(/a changé entre-temps/)).toBeInTheDocument();
    expect(await screen.findByText('Active')).toBeInTheDocument();
    expect(detailReads()).toBe(2);
    expect(actionButtons().map((b) => b.textContent)).toEqual(['Demander la suspension']);
  });

  it('422 sous le champ ; nouvelle clé après le refus, même clé après une erreur réseau ; double clic = un seul envoi', async () => {
    const user = userEvent.setup();
    await openDetail('DRAFT');
    await user.click(btn("Demander l'activation"));
    await user.type(screen.getByLabelText('Référence de conformité (obligatoire)'), 'REF-1');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/compliance_ref', message: 'Référence refusée' }],
      }),
    );
    await user.click(btn("Envoyer la demande d'activation"));
    expect(await screen.findByText('Référence refusée')).toBeInTheDocument();
    post.mockRejectedValueOnce(NETWORK());
    await user.click(btn("Envoyer la demande d'activation"));
    await screen.findByText('Impossible de joindre le serveur. Vérifiez votre connexion.');
    let release: (v: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => (release = r)));
    const send = btn("Envoyer la demande d'activation");
    await user.dblClick(send);
    expect(post).toHaveBeenCalledTimes(3);
    release({ approval_request_id: APPROVAL });
    await screen.findByText(/Demande créée/);
    // OP-N267 : le 422 est enregistré et rejoué par l'API sous sa clé ; la correction part sous une nouvelle clé,
    // puis la même clé repart après l'erreur réseau (l'écriture a pu avoir lieu).
    const keys = post.mock.calls.map((c) => c[3].idempotencyKey);
    expect(keys[1]).not.toBe(keys[0]);
    expect(keys[2]).toBe(keys[1]);
  });

  it('REAUTH_REQUIRED : reprise avec la même clé et la même référence', async () => {
    const user = userEvent.setup();
    const opened = jest.spyOn(window, 'open').mockReturnValue(null);
    await openDetail('DRAFT');
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL });
    await user.click(btn("Demander l'activation"));
    await user.type(screen.getByLabelText('Référence de conformité (obligatoire)'), 'REF-1');
    await user.click(btn("Envoyer la demande d'activation"));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![2]).toEqual({ status: 'ACTIVE', compliance_ref: 'REF-1' });
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
    opened.mockRestore();
  });

  it('messages en anglais', async () => {
    const user = userEvent.setup();
    await openDetail('ACTIVE', { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    await user.click(btn('Request suspension'));
    post.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    await user.click(btn('Send the suspension request'));
    expect(await screen.findByText('This item could not be found.')).toBeInTheDocument();
  });
});

describe('création d’un brouillon', () => {
  async function openCreate(opts: Parameters<typeof renderWithShell>[1] = OPERATOR) {
    get.mockResolvedValue({ data: [], has_more: false });
    const user = userEvent.setup();
    const r = renderWithShell(<PspList organizerId={ORG} />, opts);
    await user.click(await screen.findByRole('button', { name: 'Créer un brouillon' }));
    return { user, ...r };
  }
  type User = ReturnType<typeof userEvent.setup>;
  const SK = 'sk_live_51HzzzzSECRETKEYvalue';
  const WHSEC = 'whsec_NOTIF_SECRET_value';
  const SECRET_FIELDS_BY_PROVIDER: Record<string, [string, string][]> = {
    WAVE: [
      ["Clé d'API Wave", 'wave_sk_api'],
      ['Secret de signature des notifications (webhook)', 'wave_whsec_notif'],
    ],
    STRIPE: [
      ['Clé secrète Stripe', SK],
      ['Secret de signature des notifications (webhook)', WHSEC],
    ],
    PAYDUNYA: [
      ['Clé maître PayDunya', 'pd_master_val'],
      ['Clé privée PayDunya', 'pd_private_val'],
      ['Jeton PayDunya', 'pd_token_val'],
    ],
  };
  const fillHolder = (user: User) =>
    user.selectOptions(screen.getByLabelText('Titulaire des fonds'), ORG);
  const fillSecrets = async (user: User, provider: string) => {
    for (const [label, value] of SECRET_FIELDS_BY_PROVIDER[provider]!)
      await user.type(screen.getByLabelText(label), value);
  };
  const fill = async (user: User, provider = 'WAVE') => {
    // Sélecteur du titulaire (11/12/2026) : l'organisateur lui-même.
    await fillHolder(user);
    await fillSecrets(user, provider);
  };
  const choose = async (user: User, method: string, provider: string) => {
    await user.selectOptions(screen.getByLabelText('Moyen de paiement'), method);
    await user.selectOptions(screen.getByLabelText('Fournisseur'), provider);
  };
  const STORED = { secret_ref: SECRET };
  const FIXED = { is_default: false, method: 'WAVE', provider: 'WAVE', holder_party_id: ORG };
  /** Les deux appels : `storePspSecret` rend la référence, puis `createPspConfiguration`. */
  const bothCalls = () => {
    post.mockImplementation((op: string) =>
      Promise.resolve(op === 'storePspSecret' ? STORED : cfg('DRAFT')),
    );
  };
  const storeCalls = () => post.mock.calls.filter((c) => c[0] === 'storePspSecret');
  const createCalls = () => post.mock.calls.filter((c) => c[0] === 'createPspConfiguration');
  const noSecretAnywhere = (...values: string[]) => {
    const dump = JSON.stringify([
      document.body.innerHTML,
      Object.entries(localStorage),
      Object.entries(sessionStorage),
      window.location.href,
    ]);
    for (const v of values) expect(dump).not.toContain(v);
    for (const i of Array.from(document.querySelectorAll('input')))
      for (const v of values) expect(i.value).not.toContain(v);
  };

  it('WAVE : dépôt puis création, corps exacts, champs masqués, vidés après succès', async () => {
    const { user } = await openCreate();
    expect(screen.getByLabelText("Clé d'API Wave")).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText("Clé d'API Wave")).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByLabelText('Secret de signature des requêtes Wave (facultatif)')).toHaveValue(
      '',
    );
    expect(screen.queryByLabelText('Référence du secret')).not.toBeInTheDocument();
    await fill(user);
    await user.type(
      screen.getByLabelText('Secret de signature des requêtes Wave (facultatif)'),
      'wave_sign_val',
    );
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0]).toEqual([
      'storePspSecret',
      { organizer_id: ORG },
      {
        holder_party_id: ORG,
        provider: 'WAVE',
        credentials: { api_key: 'wave_sk_api', request_signing_secret: 'wave_sign_val' },
        notification_secret: 'wave_whsec_notif',
      },
      { idempotencyKey: expect.any(String) },
    ]);
    expect(post.mock.calls[1]).toEqual([
      'createPspConfiguration',
      { organizer_id: ORG },
      { ...FIXED, secret_ref: SECRET },
      { idempotencyKey: expect.any(String) },
    ]);
    expect(post.mock.calls[0]![3].idempotencyKey).not.toBe(post.mock.calls[1]![3].idempotencyKey);
    const link = await screen.findByRole('link', { name: 'Ouvrir la configuration' });
    expect(link).toHaveAttribute('href', `/fr/psp/config/${CFG}`);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain('wave_sk_api');
  });

  it('WAVE : secret de signature des requêtes facultatif, absent du corps s’il est vide', async () => {
    const { user } = await openCreate();
    await fill(user);
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(storeCalls()[0]![2].credentials).toEqual({ api_key: 'wave_sk_api' });
  });

  it('STRIPE : clé secrète et secret du webhook', async () => {
    const { user } = await openCreate();
    await choose(user, 'CARD', 'STRIPE');
    await fill(user, 'STRIPE');
    await user.click(screen.getByLabelText(/Configuration par défaut/));
    await user.type(screen.getByLabelText('Valide à partir de (facultatif)'), '2026-12-10T08:00');
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(storeCalls()[0]![2]).toEqual({
      holder_party_id: ORG,
      provider: 'STRIPE',
      credentials: { secret_key: SK },
      notification_secret: WHSEC,
    });
    const body = createCalls()[0]![2];
    expect(body).toMatchObject({
      method: 'CARD',
      provider: 'STRIPE',
      secret_ref: SECRET,
      is_default: true,
    });
    expect(body.valid_from).toBe(new Date('2026-12-10T08:00').toISOString());
    expect('valid_until' in body).toBe(false);
  });

  it('PAYDUNYA : trois identifiants, aucun notification_secret envoyé', async () => {
    const { user } = await openCreate();
    await choose(user, 'CARD', 'PAYDUNYA');
    expect(
      screen.queryByLabelText(/Secret de signature des notifications/),
    ).not.toBeInTheDocument();
    await fill(user, 'PAYDUNYA');
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const deposit = storeCalls()[0]![2];
    expect(deposit).toEqual({
      holder_party_id: ORG,
      provider: 'PAYDUNYA',
      credentials: {
        master_key: 'pd_master_val',
        private_key: 'pd_private_val',
        token: 'pd_token_val',
      },
    });
    expect('notification_secret' in deposit).toBe(false);
  });

  it('carte : fournisseurs PayDunya et Stripe seulement', async () => {
    const { user } = await openCreate();
    await user.selectOptions(screen.getByLabelText('Moyen de paiement'), 'CARD');
    expect(
      within(screen.getByLabelText('Fournisseur'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['PayDunya', 'Stripe']);
  });

  it('ORANGE_MONEY : aucun champ secret, note, aucun dépôt, référence de démonstration', async () => {
    const { user } = await openCreate();
    await choose(user, 'ORANGE_MONEY', 'ORANGE_MONEY');
    expect(screen.getByText('Orange Money est simulé : aucun identifiant à saisir.')).toBeVisible();
    expect(document.querySelectorAll('input[type="password"]')).toHaveLength(0);
    await fillHolder(user);
    post.mockResolvedValue(cfg('DRAFT'));
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(storeCalls()).toHaveLength(0);
    expect(post).toHaveBeenCalledWith(
      'createPspConfiguration',
      { organizer_id: ORG },
      {
        method: 'ORANGE_MONEY',
        provider: 'ORANGE_MONEY',
        holder_party_id: ORG,
        secret_ref: `psp/${ORG}/demo-om`,
        is_default: false,
      },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('identifiant obligatoire manquant : bloqué avant tout appel', async () => {
    const { user } = await openCreate();
    await fillHolder(user);
    await user.type(screen.getByLabelText("Clé d'API Wave"), 'wave_sk_api');
    await user.click(btn('Créer le brouillon'));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText('Ce champ est obligatoire.')).toBeVisible();
  });

  it('titulaire non choisi : bloqué avant l’envoi', async () => {
    const { user } = await openCreate();
    await fillSecrets(user, 'WAVE');
    await user.click(btn('Créer le brouillon'));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText('Choisissez le titulaire des fonds.')).toBeVisible();
  });

  it('titulaires proposés : l’organisateur, le prestataire et les tiers détenteurs des événements', async () => {
    const THIRD = '00000000-0000-4000-8000-0000000000cc';
    get.mockImplementation((op: string) =>
      Promise.resolve(
        op === 'listEvents'
          ? {
              data: [
                { funds_holder: 'THIRD_PARTY', funds_holder_party_id: THIRD },
                { funds_holder: 'ORGANIZER', funds_holder_party_id: null },
              ],
              has_more: false,
            }
          : { data: [], has_more: false },
      ),
    );
    const user = userEvent.setup();
    renderWithShell(<PspList organizerId={ORG} />, OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Créer un brouillon' }));
    const select = screen.getByLabelText('Titulaire des fonds');
    await waitFor(() =>
      expect(
        within(select)
          .getAllByRole('option')
          .map((o) => o.getAttribute('value')),
      ).toContain(THIRD),
    );
    const values = within(select)
      .getAllByRole('option')
      .map((o) => o.getAttribute('value'));
    expect(values[0]).toBe('');
    expect(values).toContain(ORG);
    expect(values).toHaveLength(4);
    expect(within(select).getByRole('option', { name: /^Organisateur — / })).toHaveValue(ORG);
    expect(
      within(select).getByRole('option', { name: /^Tiers détenteur des fonds — / }),
    ).toHaveValue(THIRD);
  });

  it('dépôt réussi puis création refusée : nouvel essai sans second dépôt', async () => {
    const { user } = await openCreate();
    await fill(user);
    post.mockImplementation((op: string) =>
      op === 'storePspSecret'
        ? Promise.resolve(STORED)
        : Promise.reject(
            new ApiFailure({
              status: 422,
              code: 'VALIDATION_FAILED',
              fieldErrors: [{ pointer: '/valid_until', message: 'x' }],
            }),
          ),
    );
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    await screen.findByRole('alert');
    // Les identifiants saisis sont toujours là : la personne corrige la date et réessaie.
    expect(screen.getByLabelText("Clé d'API Wave")).toHaveValue('wave_sk_api');
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(storeCalls()).toHaveLength(1);
    expect(createCalls()).toHaveLength(2);
    expect(createCalls()[1]![2].secret_ref).toBe(SECRET);
    // Refus définitif de la création : nouvelle clé pour le second essai.
    expect(createCalls()[1]![3].idempotencyKey).not.toBe(createCalls()[0]![3].idempotencyKey);
  });

  it('identifiant modifié après un dépôt : nouveau dépôt sous une nouvelle clé', async () => {
    const { user } = await openCreate();
    await fill(user);
    post.mockImplementation((op: string) =>
      op === 'storePspSecret'
        ? Promise.resolve(STORED)
        : Promise.reject(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' })),
    );
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    await user.type(screen.getByLabelText("Clé d'API Wave"), 'X');
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(4));
    expect(storeCalls()).toHaveLength(2);
    expect(storeCalls()[1]![3].idempotencyKey).not.toBe(storeCalls()[0]![3].idempotencyKey);
    expect(storeCalls()[1]![2].credentials.api_key).toBe('wave_sk_apiX');
  });

  it('secrets absents du DOM, du stockage et de l’URL après succès, et après fermeture/réouverture', async () => {
    const { user } = await openCreate();
    await fill(user);
    noSecretAnywhere(); // contrôle de l'aide : rien à chercher
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await screen.findByRole('link', { name: 'Ouvrir la configuration' });
    noSecretAnywhere('wave_sk_api', 'wave_whsec_notif');
    // Fermeture avec saisie en cours, puis réouverture.
    await user.click(screen.getByRole('button', { name: 'Créer un brouillon' }));
    await user.type(screen.getByLabelText("Clé d'API Wave"), 'wave_sk_second');
    await user.click(btn('Annuler'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    noSecretAnywhere('wave_sk_second');
    await user.click(screen.getByRole('button', { name: 'Créer un brouillon' }));
    expect(screen.getByLabelText("Clé d'API Wave")).toHaveValue('');
    noSecretAnywhere('wave_sk_second');
  });

  it('503 du dépôt : message du coffre indisponible, aucune création, secrets gardés', async () => {
    const { user } = await openCreate();
    await fill(user);
    post.mockRejectedValue(new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' }));
    await user.click(btn('Créer le brouillon'));
    await screen.findByRole('alert');
    expect(post).toHaveBeenCalledTimes(1);
    expect(createCalls()).toHaveLength(0);
    expect(document.body.textContent).not.toContain('wave_sk_api');
    expect(screen.getByLabelText("Clé d'API Wave")).toHaveValue('wave_sk_api');
  });

  it('422 du dépôt : texte fixe sous le champ, valeur non répétée, champ vidé', async () => {
    const { user } = await openCreate();
    await fill(user);
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [
          { pointer: '/credentials/api_key', message: 'invalide : wave_sk_api (trop court)' },
        ],
      }),
    );
    await user.click(btn('Créer le brouillon'));
    expect(await screen.findByText(/refusée par le coffre/)).toBeVisible();
    expect(document.body.textContent).not.toContain('invalide :');
    expect(document.body.textContent).not.toContain('wave_sk_api');
    await waitFor(() => expect(screen.getByLabelText("Clé d'API Wave")).toHaveValue(''));
    expect(createCalls()).toHaveLength(0);
  });

  it('409 du dépôt (référence prise) : nouvelle clé au nouvel essai', async () => {
    const { user } = await openCreate();
    await fill(user);
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(btn('Créer le brouillon'));
    await screen.findByRole('alert');
    bothCalls();
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(storeCalls()[1]![3].idempotencyKey).not.toBe(storeCalls()[0]![3].idempotencyKey);
  });

  it('422 sur le fournisseur : sous le bon champ', async () => {
    const { user } = await openCreate();
    await fill(user);
    bothCalls();
    post.mockImplementation((op: string) =>
      op === 'storePspSecret'
        ? Promise.resolve(STORED)
        : Promise.reject(
            new ApiFailure({
              status: 422,
              code: 'VALIDATION_FAILED',
              fieldErrors: [{ pointer: '/provider', message: 'x' }],
            }),
          ),
    );
    await user.click(btn('Créer le brouillon'));
    expect(await screen.findByText(/pas compatible avec ce moyen/)).toBeVisible();
  });

  it('rejeu : même clé ; REAUTH_REQUIRED : reprise avec les mêmes corps', async () => {
    const { user } = await openCreate();
    const opened = jest.spyOn(window, 'open').mockReturnValue(null);
    await fill(user);
    post.mockRejectedValueOnce(NETWORK());
    await user.click(btn('Créer le brouillon'));
    await screen.findByText('Impossible de joindre le serveur. Vérifiez votre connexion.');
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(btn('Créer le brouillon'));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    bothCalls();
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(4));
    const stores = storeCalls();
    expect(stores).toHaveLength(3);
    expect(new Set(stores.map((c) => c[3].idempotencyKey)).size).toBe(1);
    expect(stores[2]![2]).toEqual(stores[0]![2]);
    expect(createCalls()).toHaveLength(1);
    opened.mockRestore();
  });

  it('ORGANIZER_ADMIN : aucun bouton de création', async () => {
    get.mockResolvedValue({ data: [], has_more: false });
    renderWithShell(<PspList organizerId={ORG} />, ORGANIZER);
    await screen.findByText('Aucune configuration PSP.');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('textes en anglais', async () => {
    get.mockResolvedValue({ data: [], has_more: false });
    const user = userEvent.setup();
    renderWithShell(<PspList organizerId={ORG} />, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    await user.click(await screen.findByRole('button', { name: 'Create a draft' }));
    await user.click(screen.getByRole('button', { name: 'Create the draft' }));
    expect(await screen.findByText('Choose the funds holder.')).toBeVisible();
    expect(screen.getByText(/Enter the PSP credentials/)).toBeVisible();
  });
});

describe('apparence (CSP)', () => {
  it('fiche et liste : aucun attribut style, secret_ref toujours affiché tel quel', async () => {
    const detail = await openDetail('ACTIVE');
    expect(screen.getByText('wave-key')).toBeInTheDocument();
    expect(detail.container.querySelector('[style]')).toBeNull();
    detail.unmount();
    get.mockResolvedValue({ data: [cfg('ACTIVE')], has_more: false, next_cursor: null });
    const list = renderWithShell(<PspList organizerId={ORG} />, OPERATOR);
    await screen.findAllByRole('link', { name: 'Wave' });
    expect(list.container.querySelector('[style]')).toBeNull();
  });
});

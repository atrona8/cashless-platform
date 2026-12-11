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
  await screen.findByRole('heading', { name: /Configuration PSP|PSP configuration/ });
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

  it('fiche : encart de remplacement, lien pré-rempli sans la référence du secret', async () => {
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
    expect(screen.getByLabelText('Référence du secret')).toHaveValue('');
    nav.search = '';
  });
});

describe('fiche', () => {
  it('libellé user : créé par abrégé, identifiant complet en title', async () => {
    const op = await openDetail('ACTIVE');
    expect(screen.getByTitle('00000000-0000-4000-8000-0000000000ee')).toHaveTextContent('00000000');
    op.unmount();
  });

  it('secret_ref affiché pour OPERATOR_ADMIN, absent sans message pour ORGANIZER_ADMIN', async () => {
    const op = await openDetail('ACTIVE');
    expect(screen.getByText('wave-key')).toBeInTheDocument();
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument(); // chemin complet jamais affiché
    op.unmount();
    get.mockResolvedValue(cfg('ACTIVE', { secret_ref: null }));
    renderWithShell(<PspDetail pspConfigId={CFG} />, ORGANIZER);
    await screen.findByText('Version');
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument();
    expect(screen.queryByText(/Référence du secret/)).not.toBeInTheDocument();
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
  const fill = async (user: ReturnType<typeof userEvent.setup>, secret = SECRET) => {
    // Sélecteur du titulaire (11/12/2026) : l'organisateur lui-même.
    await user.selectOptions(screen.getByLabelText('Titulaire des fonds'), ORG);
    await user.type(screen.getByLabelText('Référence du secret'), secret);
  };

  it('corps exact (champs du contrat seulement) puis lien vers la fiche, champ vidé', async () => {
    const { user } = await openCreate();
    expect(screen.getByText(/Ne saisissez jamais un secret/)).toBeVisible();
    await fill(user);
    post.mockResolvedValue(cfg('DRAFT'));
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'createPspConfiguration',
      { organizer_id: ORG },
      {
        method: 'WAVE',
        provider: 'WAVE',
        holder_party_id: ORG,
        secret_ref: SECRET,
        is_default: false,
      },
      { idempotencyKey: expect.any(String) },
    );
    const link = await screen.findByRole('link', { name: 'Ouvrir la configuration' });
    expect(link).toHaveAttribute('href', `/fr/psp/config/${CFG}`);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue(SECRET)).not.toBeInTheDocument();
  });

  it('carte : fournisseurs PayDunya et Stripe seulement ; dates et défaut envoyés', async () => {
    const { user } = await openCreate();
    await user.selectOptions(screen.getByLabelText('Moyen de paiement'), 'CARD');
    const provider = screen.getByLabelText('Fournisseur');
    expect(
      within(provider)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['PayDunya', 'Stripe']);
    await user.selectOptions(provider, 'STRIPE');
    await fill(user);
    await user.click(screen.getByLabelText(/Configuration par défaut/));
    await user.type(screen.getByLabelText('Valide à partir de (facultatif)'), '2026-12-10T08:00');
    post.mockResolvedValue(cfg('DRAFT'));
    await user.click(btn('Créer le brouillon'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0]![2];
    expect(body).toMatchObject({ method: 'CARD', provider: 'STRIPE', is_default: true });
    expect(body.valid_from).toBe(new Date('2026-12-10T08:00').toISOString());
    expect('valid_until' in body).toBe(false);
  });

  it('secret_ref hors motif (un vrai secret collé) : bloqué avant l’envoi, jamais répété', async () => {
    const { user } = await openCreate();
    await fill(user, 'sk_live_51Habcdefghijklmnop');
    await user.click(btn('Créer le brouillon'));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText(/La référence doit avoir la forme/)).toBeVisible();
    expect(document.body.textContent).not.toContain('sk_live');
  });

  it('titulaire non choisi : bloqué avant l’envoi', async () => {
    const { user } = await openCreate();
    await user.type(screen.getByLabelText('Référence du secret'), SECRET);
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

  it('422 de l’API : texte fixe sous secret_ref (valeur non répétée) et champ vidé', async () => {
    const { user } = await openCreate();
    await fill(user);
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/secret_ref', message: `ressemble à un secret: ${SECRET}` }],
      }),
    );
    await user.click(btn('Créer le brouillon'));
    expect(await screen.findByText(/Cette valeur est refusée/)).toBeVisible();
    expect(screen.queryByText(/ressemble à un secret/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Référence du secret')).toHaveValue(''));
  });

  it('422 sur le fournisseur : sous le bon champ', async () => {
    const { user } = await openCreate();
    await fill(user);
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/provider', message: 'x' }],
      }),
    );
    await user.click(btn('Créer le brouillon'));
    expect(await screen.findByText(/pas compatible avec ce moyen/)).toBeVisible();
  });

  it('rejeu : même clé ; REAUTH_REQUIRED : reprise avec le même corps', async () => {
    const user0 = await openCreate();
    const { user } = user0;
    const opened = jest.spyOn(window, 'open').mockReturnValue(null);
    await fill(user);
    post.mockRejectedValueOnce(NETWORK());
    await user.click(btn('Créer le brouillon'));
    await screen.findByText('Impossible de joindre le serveur. Vérifiez votre connexion.');
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(btn('Créer le brouillon'));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    post.mockResolvedValueOnce(cfg('DRAFT'));
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    const keys = post.mock.calls.map((c) => c[3].idempotencyKey);
    expect(new Set(keys).size).toBe(1);
    expect(post.mock.calls[2]![2]).toEqual(post.mock.calls[0]![2]);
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
    expect(screen.getByText(/Never type a secret/)).toBeVisible();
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

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import fs from 'node:fs';
import path from 'node:path';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ProfileDetail } from '@/features/jurisdictions/profile-detail';
import { ProfileList } from '@/features/jurisdictions/profile-list';
import { buildBody } from '@/features/jurisdictions/profile-form';
import { renderWithShell } from '../support/render';
import { navigationSpies } from '../support/navigation';

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  const box = screen.getByRole('combobox', { name });
  await userEvent.click(box);
  // La liste n'affiche que les 100 premiers résultats : on filtre en tapant le nom.
  if (!box.hasAttribute('readonly'))
    await userEvent.type(box, option instanceof RegExp ? option.source : option);
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PID = '00000000-0000-4000-8000-000000000001';
const NEW_PID = '00000000-0000-4000-8000-000000000002';
const APPROVAL = '00000000-0000-4000-8000-0000000000dd';
const RULES = {
  taxes: [{ code: 'TVA', rate_bp: 1800 }],
  rounding: { mode: 'HALF_UP', nested: { a: [1, 2, { b: null }] } },
  '': 'vide',
};
const profile = (extra: object = {}) => ({
  profile_id: PID,
  country_code: 'SN',
  version: 2,
  valid_from: '2026-06-01',
  breakage_destination: 'OPERATOR',
  max_wallet_balance: 200000,
  kyc_threshold: 100000,
  unidentified_max_balance: null,
  unidentified_monthly_limit: 50000,
  identified_monthly_limit: 1000000,
  rules: RULES,
  provisional_fields: [{ field: 'kyc_threshold', confirm_by: 'juriste' }],
  ...extra,
});
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const ORGANIZER = { roles: ['ORGANIZER_ADMIN'] } as const;

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

async function openDetail(opts: Parameters<typeof renderWithShell>[1] = PLATFORM) {
  get.mockResolvedValue(profile());
  const r = renderWithShell(<ProfileDetail profileId={PID} />, opts);
  await screen.findByRole('heading', { name: /Profil de législation SN/ });
  return r;
}

describe('liste', () => {
  it('lignes, lien vers le détail, filtre pays, bouton réservé à la plateforme', async () => {
    get.mockResolvedValue({
      data: [profile(), profile({ profile_id: NEW_PID, country_code: 'CI' })],
      has_more: false,
    });
    const r = renderWithShell(<ProfileList />, PLATFORM);
    expect(await screen.findByRole('link', { name: 'SN' })).toHaveAttribute(
      'href',
      `/fr/jurisdictions/${PID}`,
    );
    expect(screen.getByRole('button', { name: 'Nouveau pays' })).toBeInTheDocument();
    await pick('Filtrer par pays', /Sénégal/);
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        'listJurisdictionProfiles',
        expect.objectContaining({ country_code: 'SN' }),
      ),
    );
    r.unmount();
    renderWithShell(<ProfileList />, OPERATOR);
    await screen.findByRole('link', { name: 'SN' });
    expect(screen.queryByRole('button', { name: 'Nouveau pays' })).not.toBeInTheDocument();
  });
});

describe('détail', () => {
  it('plafonds en unités mineures, rules en lecture seule sans champ de saisie', async () => {
    await openDetail(ORGANIZER);
    expect(screen.getByText('200000 francs CFA ou centimes')).toBeInTheDocument();
    expect(screen.getByText('Aucun')).toBeInTheDocument();
    expect(screen.getByText(/à confirmer par juriste/)).toBeInTheDocument();
    expect(screen.queryByText(/kyc_threshold/)).toBeNull();
    const pre = screen.getByLabelText('Règles détaillées (lecture seule)');
    expect(pre.tagName).toBe('PRE');
    expect(JSON.parse(pre.textContent ?? '')).toEqual(RULES);
    expect(document.querySelectorAll('input, textarea, select, [contenteditable]')).toHaveLength(0);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it("OPERATOR_ADMIN : lecture seule, aucun bouton d'écriture", async () => {
    await openDetail(OPERATOR);
    expect(screen.queryByRole('button', { name: 'Nouvelle version' })).not.toBeInTheDocument();
  });

  it('aucun attribut style', async () => {
    await openDetail();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Nouvelle version' }));
    expect(document.querySelectorAll('[style]')).toHaveLength(0);
  });
});

describe('nouvelle version', () => {
  async function fill(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Nouvelle version' }));
    await user.type(screen.getByLabelText(/Date d'effet/), '2027-01-01');
  }
  it('rules : aucune saisie possible, corps identique en profondeur, 201 = détail rechargé', async () => {
    const user = userEvent.setup();
    await openDetail();
    post.mockResolvedValue(profile({ profile_id: NEW_PID, version: 3 }));
    await fill(user);
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('textarea')).toBeNull();
    expect(dialog.textContent).not.toMatch(/rules/i);
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [op, params, body, opts] = post.mock.calls[0];
    expect(op).toBe('createJurisdictionProfileVersion');
    expect(params).toEqual({ profile_id: PID });
    expect(body.rules).toEqual(RULES);
    expect(body).toEqual({
      valid_from: '2027-01-01',
      breakage_destination: 'OPERATOR',
      max_wallet_balance: 200000,
      kyc_threshold: 100000,
      unidentified_max_balance: null,
      unidentified_monthly_limit: 50000,
      identified_monthly_limit: 1000000,
      rules: RULES,
    });
    expect(opts.idempotencyKey).toMatch(/^00000000-/);
    await waitFor(() =>
      expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/jurisdictions/${NEW_PID}`),
    );
    expect(screen.queryByText(/en attente d'une seconde personne/)).not.toBeInTheDocument();
  });

  it("contrôle positif : un formulaire qui transforme rules fait échouer l'égalité", () => {
    const values = {
      country: '',
      validFrom: '2027-01-01',
      breakage: 'OPERATOR' as const,
      limits: {
        max_wallet_balance: '',
        kyc_threshold: '',
        unidentified_max_balance: '',
        unidentified_monthly_limit: '',
        identified_monthly_limit: '',
      },
    };
    expect(buildBody('version', values, RULES).rules).toEqual(RULES);
    const transformed = JSON.parse(JSON.stringify({ ...RULES, extra: 1 })) as Record<
      string,
      unknown
    >;
    expect(buildBody('version', values, transformed).rules).not.toEqual(RULES);
  });

  it("202 : bandeau gold et lien vers la demande, aucune navigation, rien d'affiché comme fait", async () => {
    const user = userEvent.setup();
    await openDetail();
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    const link = await screen.findByRole('link', { name: 'Voir la demande' });
    expect(link).toHaveAttribute('href', `/fr/approvals/${APPROVAL}`);
    expect(link.closest('[role="status"]')?.className).toMatch(/gold/);
    expect(screen.getByText(/en attente d'une seconde personne/)).toBeInTheDocument();
    expect(navigationSpies.push).not.toHaveBeenCalled();
    expect(screen.getByText('200000 francs CFA ou centimes')).toBeInTheDocument();
  });

  it("date d'effet et montant invalides : aucun appel ; réauthentification gardant la clé", async () => {
    const user = userEvent.setup();
    await openDetail();
    await user.click(screen.getByRole('button', { name: 'Nouvelle version' }));
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    expect(screen.getByText(/Date d'effet obligatoire/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Date d'effet/), '2027-01-01');
    const cap = screen.getByLabelText(/Plafond de solde d'un client identifié/);
    await user.clear(cap);
    await user.type(cap, '12,5');
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    expect(screen.getByText(/Entier positif en plus petite unité/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.clear(cap);
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL });
    window.open = jest.fn();
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    await screen.findByText(/authentifier/i);
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
    await screen.findByRole('link', { name: 'Voir la demande' });
    expect(post.mock.calls[1][3].idempotencyKey).toBe(post.mock.calls[0][3].idempotencyKey);
    expect(post.mock.calls[0][2].max_wallet_balance).toBeNull();
  });

  it('409 : message et rechargement', async () => {
    const user = userEvent.setup();
    await openDetail();
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await fill(user);
    const calls = get.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    expect(await screen.findByText(/n'est plus la dernière/)).toBeInTheDocument();
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(calls));
  });
});

describe('nouveau pays', () => {
  it('pays invalide bloqué ; corps avec rules {} ; 201 → détail du profil créé', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: [], has_more: false });
    renderWithShell(<ProfileList />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Nouveau pays' }));
    expect(
      screen.getByText(/Règles détaillées à compléter hors du back-office/),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Date d'effet/), '2027-01-01');
    await user.click(screen.getByRole('button', { name: 'Créer le profil' }));
    expect(screen.getAllByText(/2 lettres majuscules/).length).toBeGreaterThan(0);
    expect(post).not.toHaveBeenCalled();
    await pick('Pays', /Sénégal/);
    await user.type(screen.getByLabelText(/Plafond mensuel d'un client identifié/), '750000');
    post.mockResolvedValue(profile({ profile_id: NEW_PID, version: 1, rules: {} }));
    await user.click(screen.getByRole('button', { name: 'Créer le profil' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [op, params, body] = post.mock.calls[0];
    expect(op).toBe('createJurisdictionProfile');
    expect(params).toEqual({});
    expect(body).toEqual({
      country_code: 'SN',
      valid_from: '2027-01-01',
      breakage_destination: 'ORGANIZER',
      identified_monthly_limit: 750000,
      rules: {},
    });
    await waitFor(() =>
      expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/jurisdictions/${NEW_PID}`),
    );
  });
});

describe('source', () => {
  it('aucun attribut style dans la fonctionnalité', () => {
    const dir = path.resolve(__dirname, '../../../src/features/jurisdictions');
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.tsx'))) {
      expect(fs.readFileSync(path.join(dir, f), 'utf8')).not.toMatch(/\sstyle=/);
    }
  });
});

// WP16 (ADR-413) : délai de versement du profil, prérempli et toujours renvoyé dans une nouvelle version (un
// champ omis y reprendrait la valeur provisoire).
describe('délai de versement', () => {
  const WITH_DELAY = {
    default_payout_delay: 5,
    default_payout_day_type: 'CALENDAR',
    payout_delay_max: 20,
  };

  async function openVersion() {
    get.mockResolvedValue(profile(WITH_DELAY));
    renderWithShell(<ProfileDetail profileId={PID} />, PLATFORM);
    await screen.findByRole('heading', { name: /Profil de législation SN/ });
  }

  it('détail : délai, type de jours et maximum', async () => {
    await openVersion();
    expect(screen.getByText('Délai de versement par défaut (jours)')).toBeInTheDocument();
    expect(screen.getByText('Jours calendaires')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
  });

  it('nouvelle version : préremplie, bornes affichées, valeurs renvoyées', async () => {
    const user = userEvent.setup();
    await openVersion();
    post.mockResolvedValue(profile({ profile_id: NEW_PID }));
    await user.click(screen.getByRole('button', { name: 'Nouvelle version' }));
    await user.type(screen.getByLabelText(/Date d'effet/), '2027-01-01');
    expect(screen.getByText(/De 0 à 365 jours/)).toBeInTheDocument();
    const delay = screen.getByLabelText('Délai de versement par défaut (jours)');
    expect(delay).toHaveValue('5');
    await user.clear(delay);
    await user.type(delay, '21');
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    expect(screen.getByText(/ne dépasse pas le délai maximal/)).toBeInTheDocument();
    await user.clear(delay);
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    expect(screen.getByText(/Entrez un nombre de jours/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.type(delay, '7');
    await user.click(screen.getByRole('button', { name: 'Publier la version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toMatchObject({
      default_payout_delay: 7,
      default_payout_day_type: 'CALENDAR',
      payout_delay_max: 20,
    });
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import fs from 'node:fs';
import path from 'node:path';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { TagKeyDetail } from '@/features/tag-keys/tag-key-detail';
import { TagKeysList } from '@/features/tag-keys/tag-keys-list';
import { parseKeyIndex } from '@/features/tag-keys/messages';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const APPROVAL = '00000000-0000-4000-8000-0000000000dd';
const EVENT = '00000000-0000-4000-8000-0000000000ee';
const SUFFIX = 'a1b2c3d4';
const key = (index: number, status: string, extra: object = {}) => ({
  operator_id: DEMO_OPERATOR_ID,
  key_index: index,
  status,
  scope: 'SHARED',
  dedicated_event_id: null,
  kms_key_ref_suffix: SUFFIX,
  kms_disabled_at: null,
  created_at: '2026-12-01T09:00:00Z',
  ...extra,
});
const job = {
  job_id: '00000000-0000-4000-8000-0000000000f1',
  operator_id: DEMO_OPERATOR_ID,
  key_index: 2,
  kind: 'CREATE_KEY',
  status: 'PENDING',
  awaiting: 'KEY_ADMIN_COMMAND',
  attempts: 3,
  last_error: 'Délai dépassé',
  progress: { done: 4, note: 'texte ignoré' },
  approval_request_id: APPROVAL,
  created_at: '2026-12-02T09:00:00Z',
  finished_at: null,
};
// Clé dédiée par défaut : seule une clé dédiée se retire (409 sinon), les tests de retrait en ont besoin.
const detail = (
  status: string,
  extra: object = { scope: 'DEDICATED', dedicated_event_id: EVENT },
) => ({
  ...key(2, status, extra),
  data_key_versions: [{ version: 1, status: 'ACTIVE', created_at: '2026-12-01T09:00:00Z' }],
  jobs: [job],
});
const btn = (name: RegExp | string) => screen.getByRole('button', { name });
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

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

function mockList() {
  get.mockImplementation(async (op: string) => {
    if (op === 'listTagKeys') {
      return {
        data: [
          key(1, 'DECRYPT_ONLY'),
          key(2, 'ACTIVE', { scope: 'DEDICATED', dedicated_event_id: EVENT }),
        ],
        has_more: false,
      };
    }
    if (op === 'listEvents') {
      return { data: [{ event_id: EVENT, name: 'Festival Dakar' }], has_more: false };
    }
    return { data: [job], has_more: false };
  });
}

describe('liste', () => {
  it('libellé : événement dédié abrégé, identifiant complet en title', async () => {
    mockList();
    renderWithShell(<TagKeysList />, OPERATOR);
    const label = await screen.findByTitle(EVENT);
    expect(label).toHaveTextContent('00000000');
    expect(screen.queryByText(EVENT)).not.toBeInTheDocument();
  });

  it('propriétés du schéma seulement, travaux avec lien vers la demande', async () => {
    mockList();
    const { container } = renderWithShell(<TagKeysList />, OPERATOR);
    expect(await screen.findByRole('link', { name: '2' })).toHaveAttribute(
      'href',
      '/fr/tag-keys/2',
    );
    expect(screen.getAllByText(SUFFIX)).toHaveLength(2);
    expect(screen.getByTitle(EVENT)).toHaveTextContent('00000000');
    expect(screen.getByText('Lecture seule')).toBeInTheDocument();
    expect(await screen.findByText('Délai dépassé')).toBeInTheDocument();
    expect(screen.getByText('done : 4')).toBeInTheDocument();
    expect(screen.queryByText(/texte ignoré/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    expect(get).toHaveBeenCalledWith(
      'listTagKeys',
      expect.objectContaining({ operator_id: DEMO_OPERATOR_ID }),
    );
    // Aucune saisie de clé ; aucun attribut style.
    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('sans prestataire : aucune requête', () => {
    renderWithShell(<TagKeysList />, { ...OPERATOR, operatorId: null });
    expect(screen.getByText(/aucun prestataire/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('sans droit : accès refusé, aucune requête', () => {
    renderWithShell(<TagKeysList />, { roles: ['CASHIER'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Demander une clé' })).toBeNull();
  });

  it('nouvelle clé partagée : corps {scope}, 202 en bandeau or avec lien, aucune mise à jour locale', async () => {
    const user = userEvent.setup();
    mockList();
    renderWithShell(<TagKeysList />, OPERATOR);
    await screen.findByRole('link', { name: '2' });
    await user.click(btn('Demander une clé'));
    expect(
      within(screen.getByRole('dialog')).queryByLabelText(/clé de données|valeur/i),
    ).toBeNull();
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL, status: 'PENDING' });
    await user.click(btn('Envoyer la demande'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'requestTagKey',
      { operator_id: DEMO_OPERATOR_ID },
      { scope: 'SHARED' },
      { idempotencyKey: expect.any(String) },
    );
    const banner = (await screen.findByText(/Demande créée/)).closest('[class*="border-gold"]');
    expect(banner).not.toBeNull();
    expect(within(banner as HTMLElement).getByRole('link')).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('nouvelle clé : réauthentification puis reprise avec la même clé', async () => {
    const user = userEvent.setup();
    mockList();
    renderWithShell(<TagKeysList />, OPERATOR);
    await screen.findByRole('link', { name: '2' });
    await user.click(btn('Demander une clé'));
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(btn('Envoyer la demande'));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
  });

  it('clé dédiée : événement obligatoire (aucun appel sinon), puis envoyé', async () => {
    const user = userEvent.setup();
    mockList();
    renderWithShell(<TagKeysList />, OPERATOR);
    await screen.findByRole('link', { name: '2' });
    await user.click(btn('Demander une clé'));
    await user.click(screen.getByRole('combobox', { name: 'Portée' }));
    await user.click(await screen.findByRole('option', { name: /dédiée/i }));
    await user.click(btn('Envoyer la demande'));
    expect(await screen.findByText(/identifiant \(UUID\)/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(screen.getByRole('combobox', { name: "Identifiant de l'événement dédié" }));
    await user.click(await screen.findByRole('option', { name: /Festival Dakar/ }));
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL });
    await user.click(btn('Envoyer la demande'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({ scope: 'DEDICATED', dedicated_event_id: EVENT });
  });
});

describe('détail', () => {
  async function open(status: string, raw = '2', extra?: object) {
    get.mockResolvedValue(extra ? detail(status, extra) : detail(status));
    const r = renderWithShell(<TagKeyDetail keyIndex={raw} />, OPERATOR);
    await screen.findByRole('heading', { name: /Clé de bracelet/ });
    return r;
  }

  it('affiche les propriétés du schéma, versions et travaux ; aucune saisie, aucun style', async () => {
    const { container } = await open('ACTIVE');
    expect(get).toHaveBeenCalledWith('getTagKey', {
      operator_id: DEMO_OPERATOR_ID,
      key_index: '2',
    });
    expect(screen.getByText(SUFFIX)).toBeInTheDocument();
    expect(screen.getByText('Version')).toBeInTheDocument();
    expect(screen.getByText('Délai dépassé')).toBeInTheDocument();
    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it.each(['abc', '01', '-1', '65536', '100000', '1.5', ' 3', '', '2e3'])(
    'index de route %p : introuvable, aucune requête',
    (raw) => {
      renderWithShell(<TagKeyDetail keyIndex={raw} />, OPERATOR);
      expect(screen.getByText('Clé introuvable.')).toBeInTheDocument();
      expect(get).not.toHaveBeenCalled();
    },
  );

  it("garde de l'index : bornes", () => {
    expect(parseKeyIndex('0')).toBe(0);
    expect(parseKeyIndex('65535')).toBe(65535);
    expect(parseKeyIndex('65536')).toBeNull();
    expect(parseKeyIndex('00')).toBeNull();
  });

  it('clé retirée : aucune action', async () => {
    await open('RETIRED');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('clé en lecture seule : retrait seul', async () => {
    await open('DECRYPT_ONLY');
    expect(screen.queryByRole('button', { name: 'Rotation' })).toBeNull();
    expect(btn('Retirer')).toBeInTheDocument();
  });

  it('rotation : aucun corps, 202 en bandeau or avec lien', async () => {
    const user = userEvent.setup();
    await open('ACTIVE');
    await user.click(btn('Rotation'));
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL });
    await user.click(btn('Demander la rotation'));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('requestDekRotation');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: DEMO_OPERATOR_ID, key_index: '2' });
    expect(post.mock.calls[0]![2]).toBeUndefined();
    const banner = (await screen.findByText(/Demande créée/)).closest('[class*="border-gold"]');
    expect(banner).not.toBeNull();
    expect(within(banner as HTMLElement).getByRole('link')).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
  });

  it('rotation : réauthentification puis reprise avec la même clé', async () => {
    const user = userEvent.setup();
    await open('ACTIVE');
    await user.click(btn('Rotation'));
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(btn('Demander la rotation'));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
  });

  it('retrait : avertissement AVANT la confirmation, bouton destructeur, aucun corps, clé stable', async () => {
    const user = userEvent.setup();
    await open('ACTIVE');
    await user.click(btn('Retirer'));
    const dialog = screen.getByRole('dialog');
    const warning = within(dialog).getByText(/Le retrait est définitif/);
    const confirm = within(dialog).getByRole('button', { name: 'Demander le retrait' });
    expect(
      warning.compareDocumentPosition(confirm) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(confirm.className).toMatch(/red|destructive/);
    post.mockRejectedValueOnce(NETWORK());
    await user.click(confirm);
    await screen.findByText('Impossible de joindre le serveur. Vérifiez votre connexion.');
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL });
    await user.click(confirm);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![0]).toBe('requestTagKeyRetirement');
    expect(post.mock.calls[1]![2]).toBeUndefined();
    expect(post.mock.calls[0]![3].idempotencyKey).toBe(post.mock.calls[1]![3].idempotencyKey);
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
  });

  it('clé partagée : retrait désactivé avec la raison, la rotation reste possible', async () => {
    await open('ACTIVE', '2', { scope: 'SHARED', dedicated_event_id: null });
    expect(btn('Retirer')).toBeDisabled();
    expect(
      screen.getByText('Clé partagée : seule une clé dédiée à un événement peut être retirée.'),
    ).toBeVisible();
    expect(btn('Rotation')).toBeEnabled();
  });

  it('rotation déjà en cours : bouton de rotation désactivé avec la raison', async () => {
    get.mockResolvedValue({
      ...detail('ACTIVE'),
      jobs: [{ ...job, kind: 'ROTATE_DEK', status: 'RUNNING', awaiting: null }],
    });
    renderWithShell(<TagKeyDetail keyIndex="2" />, OPERATOR);
    await screen.findByRole('heading', { name: /Clé de bracelet/ });
    expect(btn('Rotation')).toBeDisabled();
    expect(
      screen.getByText('Une rotation est déjà en cours pour cette clé : attendre sa fin.'),
    ).toBeVisible();
  });

  it('409 : fiche relue, avis de conflit', async () => {
    const user = userEvent.setup();
    await open('ACTIVE');
    await user.click(btn('Rotation'));
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    get.mockResolvedValue(detail('RETIRED'));
    await user.click(btn('Demander la rotation'));
    expect(await screen.findByText(/ne permet pas cette demande/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryAllByRole('button')).toHaveLength(0));
  });
});

describe('sources', () => {
  it('aucun attribut style, aucun journal côté client', () => {
    const dir = path.resolve(__dirname, '../../../src/features/tag-keys');
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.tsx'))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      expect(src).not.toMatch(/style=\{/);
      expect(src).not.toMatch(/console\./);
    }
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ClaimCodeOrder } from '@/features/media-batches/claim-codes';
import { BatchDetail } from '@/features/media-batches/batch-detail';
import { CATCHUP_MAX_ROUNDS } from '@/features/media-batches/preload-catchup';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const BATCH = '33333333-3333-4333-8333-333333333333';
const EVENT = '55555555-5555-4555-8555-555555555555';
const SECRET = 'K7QM-4XH9RT';
const CSV = `rank,code,url\n1,${SECRET},https://pay.example/c/K7QM4XH9RT\n`;
const PARAMS = { operator_id: DEMO_OPERATOR_ID, batch_id: BATCH };

interface Over {
  status?: string;
  kind?: string;
  claim_codes_issued?: boolean;
  preload_promo_amount?: number;
  event_id?: string | null;
}
const batch = (o: Over = {}) => ({
  batch_id: BATCH,
  operator_id: DEMO_OPERATOR_ID,
  organizer_id: '44444444-4444-4444-8444-444444444444',
  event_id: null,
  kind: 'PUBLIC',
  quantity: 500,
  key_index: 3,
  key_mode: 'SHARED',
  reuse_policy: 'SINGLE_USE',
  print_order_ref: 'CMD-77',
  status: 'ORDERED',
  preload_promo_amount: 0,
  deposit_amount: 0,
  deposit_mode: null,
  claim_codes_issued: false,
  created_at: '2026-12-01T10:00:00Z',
  ...o,
});
const inventory = {
  batch_id: BATCH,
  ordered: 500,
  registered: 0,
  in_stock: 0,
  issued: 0,
  active: 0,
  suspended: 0,
  blacklisted: 0,
  replaced: 0,
  released: 0,
  retired: 0,
  missing: 500,
};

function serve(o: Over = {}, eventStatus = 'LIVE'): void {
  get.mockImplementation(async (op: string) => {
    if (op === 'getMediaBatch') return batch(o);
    if (op === 'getMediaBatchInventory') return inventory;
    if (op === 'getEvent') return { event_id: EVENT, name: 'Nuit', status: eventStatus };
    return { data: [], has_more: false, next_cursor: null };
  });
}

let created: Blob[];
let revoked: string[];
beforeEach(() => {
  jest.resetAllMocks();
  created = [];
  revoked = [];
  URL.createObjectURL = jest.fn((b: Blob) => {
    created.push(b);
    return 'blob:codes';
  });
  URL.revokeObjectURL = jest.fn((u: string) => {
    revoked.push(u);
  });
  HTMLAnchorElement.prototype.click = jest.fn();
  localStorage.clear();
  sessionStorage.clear();
});

const readBlob = (b: Blob): Promise<string> =>
  new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsText(b);
  });

/** Tout ce qu'une page peut garder d'un secret : texte affiché, stockages, adresse, cache des requêtes. */
function expectForgotten(
  secret: string,
  queryClient: { getQueryCache(): { getAll(): unknown[] } },
) {
  expect(document.body.textContent).not.toContain(secret);
  expect(document.body.innerHTML).not.toContain(secret);
  expect(JSON.stringify({ ...localStorage })).not.toContain(secret);
  expect(JSON.stringify({ ...sessionStorage })).not.toContain(secret);
  expect(window.location.href).not.toContain(secret);
  expect(
    JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => (q as { state: unknown }).state),
    ),
  ).not.toContain(secret);
}

describe('commande des codes de rattachement (A11)', () => {
  it('confirmation, téléchargement immédiat, puis le fichier est oublié', async () => {
    serve();
    post.mockResolvedValue(CSV);
    const user = userEvent.setup();
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { queryClient } = renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(
      await screen.findByRole('button', { name: 'Commander les codes de rattachement' }),
    );
    expect(screen.getByText(/qu'une seule fois/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Commander et télécharger' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith('issueClaimCodeOrder', PARAMS, undefined, {
      idempotencyKey: expect.any(String),
    });
    await waitFor(() => expect(created).toHaveLength(1));
    expect(await readBlob(created[0]!)).toBe(CSV);
    await waitFor(() => expect(revoked).toEqual(['blob:codes']));
    expect(await screen.findByText(/Fichier téléchargé/)).toBeInTheDocument();
    // Oubli : ni écran, ni stockage, ni adresse, ni cache, ni console.
    expectForgotten(SECRET, queryClient);
    expect(setItem).not.toHaveBeenCalled();
    for (const spy of [log, info, warn]) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(SECRET);
    }
  });

  it('second appel : 409, « Codes déjà commandés. », aucun second fichier', async () => {
    serve();
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(
      await screen.findByRole('button', { name: 'Commander les codes de rattachement' }),
    );
    await user.click(screen.getByRole('button', { name: 'Commander et télécharger' }));
    expect(await screen.findByText('Codes déjà commandés.')).toBeInTheDocument();
    expect(created).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Commander les codes de rattachement' }),
    ).toBeNull();
  });

  it('lot dont les codes sont déjà commandés : bouton absent, message affiché', async () => {
    serve({ claim_codes_issued: true });
    renderWithShell(<BatchDetail batchId={BATCH} />);
    expect(await screen.findByText('Codes déjà commandés.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Commander les codes de rattachement' }),
    ).toBeNull();
  });

  it.each(['STAFF', 'VIP'])('lot %s : aucun code de rattachement proposé', async (kind) => {
    serve({ kind });
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await screen.findByText('Inventaire');
    expect(
      screen.queryByRole('button', { name: 'Commander les codes de rattachement' }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /Importer les associations/ })).toBeNull();
  });

  it('rôle de lecture : aucune action sur les codes', async () => {
    serve();
    renderWithShell(<BatchDetail batchId={BATCH} />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Inventaire');
    expect(
      screen.queryByRole('button', { name: 'Commander les codes de rattachement' }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Modifier le lot' })).toBeNull();
  });

  it('événement clos : lecture seule, bandeau, aucune écriture proposée', async () => {
    serve({ event_id: EVENT, preload_promo_amount: 100, claim_codes_issued: true }, 'CLOSED');
    renderWithShell(<BatchDetail batchId={BATCH} />);
    expect(
      await screen.findByText(/Événement clos : le lot est en lecture seule/),
    ).toBeInTheDocument();
    for (const name of [
      'Commander les codes de rattachement',
      'Importer les associations (CSV)',
      'Modifier le lot',
      'Marquer personnalisé',
      'Lancer le rattrapage',
    ]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });
});

describe('commande des codes : le composant se garde seul', () => {
  it('lot non PUBLIC : rien n’est rendu, même monté directement', () => {
    const { container } = renderWithShell(
      <ClaimCodeOrder
        batch={batch({ kind: 'STAFF' }) as never}
        readOnly={false}
        onOrdered={() => undefined}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('import des associations', () => {
  it('envoie le CSV tel quel, montre les lignes refusées sans jamais afficher le contenu', async () => {
    serve({ claim_codes_issued: true });
    const content = `code,uid\n${SECRET},04A1B2C3D4E5F6\nBAD-LINE-CONTENT,zz\n`;
    post.mockResolvedValue({
      accepted: 1,
      rejected: [{ line: 3, reason: 'BAD_UID' }],
    });
    const user = userEvent.setup();
    const { queryClient } = renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(
      await screen.findByRole('button', { name: 'Importer les associations (CSV)' }),
    );
    await user.upload(
      screen.getByLabelText('Fichier CSV'),
      new File([content], 'assoc.csv', { type: 'text/csv' }),
    );
    await user.click(screen.getByRole('button', { name: 'Envoyer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith('importClaimCodeAssociations', PARAMS, undefined, {
      idempotencyKey: expect.any(String),
      csv: content,
    });
    expect(await screen.findByText('1 ligne(s) acceptée(s), 1 refusée(s).')).toBeInTheDocument();
    expect(screen.getByText('Ligne 3 : UID invalide')).toBeInTheDocument();
    expectForgotten(SECRET, queryClient);
    expectForgotten('BAD-LINE-CONTENT', queryClient);
  });

  it('fichier trop gros : refusé avant tout envoi', async () => {
    serve({ claim_codes_issued: true });
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(
      await screen.findByRole('button', { name: 'Importer les associations (CSV)' }),
    );
    const big = new File(['x'], 'big.csv', { type: 'text/csv' });
    Object.defineProperty(big, 'size', { value: 2 * 1024 * 1024 });
    await user.upload(screen.getByLabelText('Fichier CSV'), big);
    expect(await screen.findByText(/Fichier trop gros/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Envoyer' }));
    expect(post).not.toHaveBeenCalled();
  });

  it('proposé seulement quand les codes sont commandés', async () => {
    serve({ claim_codes_issued: false });
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await screen.findByText('Inventaire');
    expect(screen.queryByRole('button', { name: 'Importer les associations (CSV)' })).toBeNull();
  });
});

describe('rattrapage du préchargement', () => {
  it('relance tant que processed > 0 (clé neuve à chaque tour), s’arrête à 0', async () => {
    serve({ preload_promo_amount: 100, status: 'ACTIVE' });
    post
      .mockResolvedValueOnce({ processed: 500 })
      .mockResolvedValueOnce({ processed: 120 })
      .mockResolvedValue({ processed: 0 });
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(await screen.findByRole('button', { name: 'Lancer le rattrapage' }));
    expect(
      await screen.findByText('Préchargement terminé (620 bracelets traités).'),
    ).toBeInTheDocument();
    const calls = post.mock.calls.filter((c) => c[0] === 'catchUpBatchPreload');
    expect(calls).toHaveLength(3);
    expect(calls[0]![1]).toEqual(PARAMS);
    const keys = calls.map((c) => c[3].idempotencyKey);
    expect(new Set(keys).size).toBe(3);
  });

  it('boucle bornée : arrêt à la borne même si processed reste positif', async () => {
    serve({ preload_promo_amount: 100, status: 'ACTIVE' });
    post.mockResolvedValue({ processed: 1 });
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(await screen.findByRole('button', { name: 'Lancer le rattrapage' }));
    expect(
      await screen.findByText(/Limite de 200 tours atteinte/, {}, { timeout: 10000 }),
    ).toBeInTheDocument();
    expect(post.mock.calls.filter((c) => c[0] === 'catchUpBatchPreload')).toHaveLength(
      CATCHUP_MAX_ROUNDS,
    );
  }, 20000);

  it('bouton d’arrêt : plus aucun appel après l’arrêt', async () => {
    serve({ preload_promo_amount: 100, status: 'ACTIVE' });
    let release: (v: { processed: number }) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => (release = r))).mockResolvedValue({ processed: 5 });
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(await screen.findByRole('button', { name: 'Lancer le rattrapage' }));
    await user.click(await screen.findByRole('button', { name: 'Arrêter' }));
    await act(async () => release({ processed: 7 }));
    expect(
      await screen.findByText('Arrêté : 7 bracelets traités. Relancez pour continuer.'),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('409 : le lot ne prévoit pas de préchargement', async () => {
    serve({ preload_promo_amount: 100, status: 'ACTIVE' });
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(await screen.findByRole('button', { name: 'Lancer le rattrapage' }));
    expect(await screen.findByText('Ce lot ne prévoit pas de préchargement.')).toBeInTheDocument();
  });

  it('lot sans crédits offerts : rien à rattraper', async () => {
    serve({ preload_promo_amount: 0 });
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await screen.findByText('Inventaire');
    expect(screen.queryByRole('button', { name: 'Lancer le rattrapage' })).toBeNull();
  });
});

describe('modification d’un lot commandé', () => {
  it('n’envoie que les champs changés', async () => {
    serve();
    post.mockResolvedValue(batch({}));
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(await screen.findByRole('button', { name: 'Modifier le lot' }));
    const quantity = screen.getByLabelText('Quantité');
    await user.clear(quantity);
    await user.type(quantity, '600');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'updateMediaBatch',
      PARAMS,
      { quantity: 600 },
      {
        idempotencyKey: expect.any(String),
      },
    );
  });

  it('aucune modification : rien n’est envoyé ; caution sans mode : refusée', async () => {
    serve();
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(await screen.findByRole('button', { name: 'Modifier le lot' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Aucune modification à enregistrer.')).toBeInTheDocument();
    const deposit = screen.getByLabelText('Caution par bracelet');
    await user.clear(deposit);
    await user.type(deposit, '200');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Choisissez le mode de la caution.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('seulement tant que le lot est commandé', async () => {
    serve({ status: 'PERSONALIZED' });
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await screen.findByText('Inventaire');
    expect(screen.queryByRole('button', { name: 'Modifier le lot' })).toBeNull();
  });

  it('409 : lot rechargé et dit', async () => {
    serve();
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />);
    await user.click(await screen.findByRole('button', { name: 'Modifier le lot' }));
    const quantity = screen.getByLabelText('Quantité');
    await user.clear(quantity);
    await user.type(quantity, '10');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/L'état du lot a changé/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

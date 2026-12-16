jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { BatchCreateDialog } from '@/features/media-batches/batch-create-dialog';
import { BatchDetail } from '@/features/media-batches/batch-detail';
import { BatchesScreen } from '@/features/media-batches/batches-screen';
import { nextStatuses } from '@/features/media-batches/transitions';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const BATCH = '33333333-3333-4333-8333-333333333333';
const ORGANIZER = '44444444-4444-4444-8444-444444444444';
const EVENT = '55555555-5555-4555-8555-555555555555';
const batch = (status: string) => ({
  batch_id: BATCH,
  operator_id: DEMO_OPERATOR_ID,
  organizer_id: ORGANIZER,
  event_id: null,
  kind: 'PUBLIC',
  quantity: 500,
  key_index: 3,
  key_mode: 'SHARED',
  reuse_policy: 'SINGLE_USE',
  print_order_ref: 'CMD-77',
  status,
  preload_promo_amount: 0,
  deposit_amount: 200,
  deposit_mode: 'SEPARATE',
  claim_codes_issued: false,
  created_at: '2026-12-01T10:00:00Z',
});
const inventory = {
  batch_id: BATCH,
  ordered: 500,
  registered: 120,
  in_stock: 80,
  issued: 40,
  active: 33,
  suspended: 2,
  blacklisted: 1,
  replaced: 0,
  released: 4,
  retired: 0,
  missing: 380,
};

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

function serve(status: string): void {
  get.mockImplementation(async (op: string) => {
    if (op === 'listMediaBatches') {
      return { data: [batch(status)], has_more: false, next_cursor: null };
    }
    if (op === 'getMediaBatch') return batch(status);
    if (op === 'getMediaBatchInventory') return inventory;
    if (op === 'listOrganizers') {
      return {
        data: [{ organizer_id: ORGANIZER, legal_name: 'Festival Sahel' }],
        has_more: false,
        next_cursor: null,
      };
    }
    if (op === 'listEvents') {
      return {
        data: [{ event_id: EVENT, name: 'Nuit du Sahel' }],
        has_more: false,
        next_cursor: null,
      };
    }
    return { data: [], has_more: false };
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.open = jest.fn();
  serve('ORDERED');
});

describe('lots (ORG-13)', () => {
  it('liste les lots ; création réservée au rôle qui la détient', async () => {
    renderWithShell(<BatchesScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('500')).toBeInTheDocument();
    // Liste fermée : l'état n'apparaît que dans le tableau ; le filtre d'état est une liste de choix.
    expect(within(screen.getByRole('table')).getByText('Commandé')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Statut' })).toHaveValue('Tous');
    expect(screen.queryByRole('button', { name: 'Créer un lot' })).toBeNull();
    expect(get).toHaveBeenCalledWith(
      'listMediaBatches',
      expect.objectContaining({ operator_id: DEMO_OPERATOR_ID }),
    );
  });

  it('rôle sans droit : accès refusé, aucune lecture', () => {
    renderWithShell(<BatchesScreen />, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('création : corps exact, puis liste rechargée', async () => {
    post.mockResolvedValue(batch('ORDERED'));
    const user = userEvent.setup();
    renderWithShell(<BatchesScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Créer un lot' }));
    await pick('Organisateur', /Festival Sahel/);
    await user.type(screen.getByLabelText('Quantité'), '500');
    await user.clear(screen.getByLabelText('Indice de clé'));
    await user.type(screen.getByLabelText('Indice de clé'), '3');
    await user.clear(screen.getByLabelText('Caution par bracelet'));
    await user.type(screen.getByLabelText('Caution par bracelet'), '200');
    await pick('Mode de la caution', 'Séparée');
    await user.click(screen.getByRole('button', { name: 'Créer le lot' }));
    expect(await screen.findByText('Lot créé.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      'createMediaBatch',
      { operator_id: DEMO_OPERATOR_ID },
      {
        organizer_id: ORGANIZER,
        kind: 'PUBLIC',
        quantity: 500,
        key_index: 3,
        key_mode: 'SHARED',
        reuse_policy: 'SINGLE_USE',
        deposit_amount: 200,
        deposit_mode: 'SEPARATE',
      },
      { idempotencyKey: expect.any(String) },
    );
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'listMediaBatches').length).toBeGreaterThan(1),
    );
  });

  it('création : caution sans mode ou quantité fausse, aucun envoi ; 422 sous le champ', async () => {
    const user = userEvent.setup();
    renderWithShell(<BatchCreateDialog onClose={jest.fn()} onCreated={jest.fn()} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await pick('Organisateur', /Festival Sahel/);
    await user.click(screen.getByRole('button', { name: 'Créer le lot' }));
    expect(await screen.findByText('Entrez un entier entre 1 et 1 000 000.')).toBeVisible();
    await user.type(screen.getByLabelText('Quantité'), '10');
    await user.type(screen.getByLabelText('Indice de clé'), '1');
    await user.clear(screen.getByLabelText('Caution par bracelet'));
    await user.type(screen.getByLabelText('Caution par bracelet'), '50');
    await user.click(screen.getByRole('button', { name: 'Créer le lot' }));
    expect(await screen.findByText('Choisissez le mode de la caution.')).toBeVisible();
    expect(post).not.toHaveBeenCalled();
    await pick('Mode de la caution', /Prélevée/);
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/key_index', message: 'Clé inconnue ou inactive.' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Créer le lot' }));
    expect(await screen.findByText('Clé inconnue ou inactive.')).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('indice de clé : aucun défaut faux ; le refus de l’API se lit sous le champ (UX-060)', async () => {
    const user = userEvent.setup();
    renderWithShell(<BatchCreateDialog onClose={jest.fn()} onCreated={jest.fn()} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    const key = screen.getByLabelText('Indice de clé');
    expect(key).toHaveValue('');
    expect(screen.getByText(/Demandez-le au prestataire/)).toBeInTheDocument();
    await pick('Organisateur', /Festival Sahel/);
    await user.type(screen.getByLabelText('Quantité'), '10');
    await user.type(key, '0');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        detail: 'key_index : aucune clé d’index 0 pour ce prestataire.',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Créer le lot' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Aucune clé d’index 0 pour ce prestataire.',
    );
    expect(key).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/key_index/)).toBeNull();
  });

  it('double clic sur la création : un seul envoi', async () => {
    let release!: (v: unknown) => void;
    post.mockReturnValue(new Promise((r) => (release = r)));
    const user = userEvent.setup();
    renderWithShell(<BatchCreateDialog onClose={jest.fn()} onCreated={jest.fn()} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await pick('Organisateur', /Festival Sahel/);
    await user.type(screen.getByLabelText('Quantité'), '10');
    await user.type(screen.getByLabelText('Indice de clé'), '1');
    await pick(/Événement réservé/, /Nuit du Sahel/);
    await user.dblClick(screen.getByRole('button', { name: 'Créer le lot' }));
    expect(post).toHaveBeenCalledTimes(1);
    await act(async () => release(batch('ORDERED')));
  });
});

describe('transitions admises (contrat)', () => {
  it('table : un seul sens, ACTIVE ⇄ SUSPENDED, rien après la clôture', () => {
    expect(nextStatuses('ORDERED')).toEqual(['PERSONALIZED']);
    expect(nextStatuses('PERSONALIZED')).toEqual(['DELIVERED']);
    expect(nextStatuses('DELIVERED')).toEqual(['ACTIVE']);
    expect(nextStatuses('ACTIVE')).toEqual(['SUSPENDED']);
    expect(nextStatuses('SUSPENDED')).toEqual(['ACTIVE']);
    expect(nextStatuses('CLOSED')).toEqual([]);
  });
});

describe('fiche d’un lot', () => {
  it('rend l’inventaire et ne propose que le passage admis', async () => {
    renderWithShell(<BatchDetail batchId={BATCH} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Inventaire')).toBeInTheDocument();
    expect(screen.getByText('Manquants au registre')).toBeInTheDocument();
    expect(screen.getByText('380')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marquer personnalisé' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activer' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Suspendre' })).toBeNull();
  });

  it('un rôle de lecture ne voit aucun bouton de passage', async () => {
    renderWithShell(<BatchDetail batchId={BATCH} />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Inventaire');
    expect(screen.queryByRole('button', { name: 'Marquer personnalisé' })).toBeNull();
  });

  it('changement de statut : confirmation puis corps {status}', async () => {
    post.mockResolvedValue(batch('PERSONALIZED'));
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Marquer personnalisé' }));
    expect(screen.getByText(/passera de « Commandé » à « Personnalisé »/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'setMediaBatchStatus',
      { operator_id: DEMO_OPERATOR_ID, batch_id: BATCH },
      { status: 'PERSONALIZED' },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('suspension : motif obligatoire, puis corps {status, reason}', async () => {
    serve('ACTIVE');
    post.mockResolvedValue(batch('SUSPENDED'));
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Suspendre' }));
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Motif'), 'Stock volé');
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({ status: 'SUSPENDED', reason: 'Stock volé' });
  });

  it('409 : message « état changé », lot rechargé, dialogue fermé', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT' }));
    const user = userEvent.setup();
    renderWithShell(<BatchDetail batchId={BATCH} />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Marquer personnalisé' }));
    const before = get.mock.calls.filter((c) => c[0] === 'getMediaBatch').length;
    serve('PERSONALIZED');
    await user.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByText(/L'état du lot a changé/)).toBeVisible();
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getMediaBatch').length).toBeGreaterThan(before),
    );
    expect(await screen.findByRole('button', { name: 'Marquer livré' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('rôle sans droit : accès refusé, aucune lecture', () => {
    renderWithShell(<BatchDetail batchId={BATCH} />, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('aucun attribut style', async () => {
    const { container } = renderWithShell(<BatchDetail batchId={BATCH} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await screen.findByText('Inventaire');
    expect(container.querySelector('[style]')).toBeNull();
  });
});

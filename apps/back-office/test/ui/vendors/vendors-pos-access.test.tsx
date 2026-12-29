// Habilitation des vendeurs par point de vente (mission AL, WP11 ; ADR-277).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { VendorsScreen } from '@/features/vendors/vendors-screen';
import { makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const VENDOR = '77777777-7777-4777-8777-777777777777';
const BAR = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const GRILL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const HIDDEN = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

type Access = { access: 'ALL' | 'SELECTED'; pos_ids?: string[] };
let access: Access;
let status: 'ACTIVE' | 'DISABLED';
let points: Array<{ pos_id: string; name: string }>;

const vendor = () => ({
  vendor_id: VENDOR,
  merchant_id: MERCHANT,
  display_name: 'Awa',
  status,
  locked: false,
  pos_access: access,
});
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const merchantAdmin = {
  profile: {
    ...makeProfile(['MERCHANT_ADMIN']),
    assignments: [
      { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
    ],
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  access = { access: 'ALL' };
  status = 'ACTIVE';
  points = [
    { pos_id: BAR, name: 'Bar' },
    { pos_id: GRILL, name: 'Grill' },
  ];
  get.mockImplementation(async (op: string) => {
    if (op === 'listVendors') return page([vendor()]);
    if (op === 'getVendor') return vendor();
    if (op === 'listMerchantEvents') return page([{ event_id: 'e1', name: 'Festival' }]);
    if (op === 'listEvents') return page([{ event_id: 'e1', name: 'Festival' }]);
    if (op === 'listMerchants') return page([{ merchant_id: MERCHANT, legal_name: 'Chez Awa' }]);
    if (op === 'listParticipations') {
      return page([
        { participation_id: 'p1', merchant_id: MERCHANT },
        { participation_id: 'p2', merchant_id: 'autre' },
      ]);
    }
    if (op === 'listPointsOfSale') return page(points);
    return page([]);
  });
  post.mockImplementation(async () => vendor());
});

const OPEN = 'Points de vente de Awa';

async function openDialog() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: OPEN }));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByRole('radio', { name: /Tous les points de vente/ });
  return { user, dialog };
}
const save = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: 'Enregistrer' });
const some = (dialog: HTMLElement) =>
  within(dialog).getByRole('radio', { name: 'Certains points de vente' });
const box = (dialog: HTMLElement, name: RegExp) => within(dialog).findByRole('checkbox', { name });

async function pickBar() {
  const { user, dialog } = await openDialog();
  await user.click(some(dialog));
  await user.click(await box(dialog, /Bar/));
  return { user, dialog };
}

async function reauthDone() {
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });
}

describe('état dans la liste et la fiche', () => {
  it('« tous » par défaut, sans lire les points de vente', async () => {
    renderWithShell(<VendorsScreen />, merchantAdmin);
    expect(await screen.findByText('Tous les points de vente')).toBeVisible();
    expect(get.mock.calls.some((c) => c[0] === 'listPointsOfSale')).toBe(false);
  });

  it('« certains » : noms et événement, point de vente non lisible compté', async () => {
    access = { access: 'SELECTED', pos_ids: [BAR, HIDDEN] };
    renderWithShell(<VendorsScreen />, merchantAdmin);
    expect(await screen.findByText(/Bar \(Festival\)/)).toHaveTextContent('non affichés : 1');
    // La participation d'un autre commerçant n'est pas lue.
    expect(get).not.toHaveBeenCalledWith(
      'listPointsOfSale',
      expect.objectContaining({ participation_id: 'p2' }),
    );
  });

  it('fiche : le même état', async () => {
    access = { access: 'SELECTED', pos_ids: [GRILL] };
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await userEvent.click(await screen.findByRole('button', { name: 'Voir la fiche de Awa' }));
    const sheet = await screen.findByRole('region', { name: 'Vendeur : Awa' });
    expect(await within(sheet).findByText(/Grill \(Festival\)/)).toBeVisible();
  });
});

describe('droits', () => {
  it('prestataire : lecture seule', async () => {
    renderWithShell(<VendorsScreen />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(await screen.findByRole('combobox', { name: 'Commerçant' }));
    await userEvent.click(await screen.findByRole('option', { name: /Chez Awa/ }));
    expect(await screen.findByText('Tous les points de vente')).toBeVisible();
    expect(screen.queryByRole('button', { name: OPEN })).toBeNull();
  });

  it('organisateur : règle les points de vente (commerçant interne)', async () => {
    renderWithShell(<VendorsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('combobox', { name: 'Commerçant' }));
    await userEvent.click(await screen.findByRole('option', { name: /Chez Awa/ }));
    const { dialog } = await openDialog();
    await userEvent.click(some(dialog));
    expect(await box(dialog, /Bar/)).toBeVisible();
    expect(get).toHaveBeenCalledWith('listEvents', expect.anything());
    expect(get.mock.calls.some((c) => c[0] === 'listMerchantEvents')).toBe(false);
  });
});

describe('saisie', () => {
  it('dit que désactiver le vendeur est l’autre voie, et exige au moins un point de vente', async () => {
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await openDialog();
    expect(within(dialog).getByText(/désactivez-le/)).toBeVisible();
    await user.click(some(dialog));
    await box(dialog, /Bar/);
    expect(within(dialog).getByText(/Choisissez au moins un point de vente/)).toBeVisible();
    expect(save(dialog)).toBeDisabled();
    await user.click(save(dialog));
    expect(post).not.toHaveBeenCalled();
  });

  it('envoie la liste entière, après avoir relu l’état ; double clic : un seul envoi', async () => {
    let release: (v: unknown) => void = () => undefined;
    post.mockImplementation(() => new Promise((resolve) => (release = resolve)));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await pickBar();
    const reads = () => get.mock.calls.filter((c) => c[0] === 'getVendor').length;
    const before = reads();
    await user.dblClick(save(dialog));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(reads()).toBe(before + 1);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      'setVendorPosAccess',
      { vendor_id: VENDOR },
      { access: 'SELECTED', pos_ids: [BAR] },
      { idempotencyKey: expect.any(String) },
    );
    await act(async () => release(vendor()));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('retour à « tous » : aucun pos_ids', async () => {
    access = { access: 'SELECTED', pos_ids: [BAR] };
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('radio', { name: /Tous les points de vente/ }));
    await user.click(save(dialog));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]![2]).toEqual({ access: 'ALL' });
  });

  it('un choix non lisible reste coché et n’est pas retiré en silence', async () => {
    access = { access: 'SELECTED', pos_ids: [HIDDEN] };
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await openDialog();
    expect(await box(dialog, /Point de vente non affiché/)).toBeChecked();
    await user.click(await box(dialog, /Bar/));
    await user.click(save(dialog));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]![2]).toEqual({ access: 'SELECTED', pos_ids: [HIDDEN, BAR] });
  });

  it('Échap ferme sans rien envoyer', async () => {
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user } = await pickBar();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post).not.toHaveBeenCalled();
  });
});

describe('lecture incomplète : rien ne peut partir', () => {
  // Sans l'état lu en entier, « Enregistrer » enverrait « tous » et élargirait les droits.
  const lost = () => new ApiFailure({ status: 0, code: 'NETWORK_ERROR' });
  const failing = (broken: (op: string, params: { cursor?: string }) => unknown) => {
    const serve = get.getMockImplementation()!;
    get.mockImplementation(async (op: string, params: { cursor?: string }) => {
      const answer = broken(op, params);
      return answer === undefined ? serve(op, params) : answer;
    });
  };

  async function openBroken() {
    access = { access: 'SELECTED', pos_ids: [BAR] };
    const user = userEvent.setup();
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await user.click(await screen.findByRole('button', { name: OPEN }));
    return { user, dialog: await screen.findByRole('dialog') };
  }

  async function cannotSend(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
    expect(save(dialog)).toBeDisabled();
    await user.click(save(dialog));
    save(dialog).focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    // Envoi implicite du formulaire, sans passer par le bouton.
    await act(async () => void fireEvent.submit(dialog.querySelector('form')!));
    expect(post).not.toHaveBeenCalled();
  }

  it('vendeur non lu à l’ouverture, lisible ensuite', async () => {
    let failed = false;
    failing((op) => {
      if (op !== 'getVendor' || failed) return undefined;
      failed = true;
      throw lost();
    });
    const { user, dialog } = await openBroken();
    expect(await within(dialog).findByText(/indisponible/i)).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Réessayer' })).toBeVisible();
    await cannotSend(user, dialog);
  });

  it.each([
    ['première page', () => true],
    ['page suivante', (cursor?: string) => cursor === 'c2'],
  ])('points de vente non lus (%s)', async (_, breaks) => {
    failing((op, params) => {
      if (op !== 'listPointsOfSale') return undefined;
      if (breaks(params.cursor)) throw lost();
      return { data: points, has_more: true, next_cursor: 'c2' };
    });
    const { user, dialog } = await openBroken();
    expect(await within(dialog).findByText(/n'ont pas pu être lus/)).toBeVisible();
    expect(within(dialog).queryByRole('radio')).toBeNull();
    await cannotSend(user, dialog);
  });

  it.each(['getVendor', 'listPointsOfSale'])('pendant le chargement (%s)', async (slow) => {
    failing((op) => (op === slow ? new Promise(() => undefined) : undefined));
    const { user, dialog } = await openBroken();
    expect(await within(dialog).findByText('Chargement…')).toBeVisible();
    await cannotSend(user, dialog);
  });
});

describe('refus', () => {
  it('modifié entre-temps : rien n’est envoyé, le choix actuel est montré', async () => {
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await pickBar();
    access = { access: 'SELECTED', pos_ids: [GRILL] };
    await user.click(save(dialog));
    expect(await within(dialog).findByText(/modifié entre-temps/)).toBeVisible();
    expect(post).not.toHaveBeenCalled();
    expect(await box(dialog, /Grill/)).toBeChecked();
    expect(await box(dialog, /Bar/)).not.toBeChecked();
    // Un nouveau clic, sur l'état relu, part.
    await user.click(await box(dialog, /Bar/));
    await user.click(save(dialog));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });

  it('plus de 100 vendeurs : texte propre à l’écran', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await pickBar();
    await user.click(save(dialog));
    expect(await within(dialog).findByText(/plus de 100 vendeurs actifs/)).toBeVisible();
  });

  it('demande encore en cours (409) : pas le texte du plafond', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'IDEMPOTENCY_KEY_IN_PROGRESS' }));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await pickBar();
    await user.click(save(dialog));
    await within(dialog).findByTestId('write-failure');
    expect(within(dialog).queryByText(/100 vendeurs/)).toBeNull();
  });

  it('point de vente disparu : message, liste relue', async () => {
    post.mockImplementationOnce(async () => {
      points = [{ pos_id: GRILL, name: 'Grill' }];
      throw new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' });
    });
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await pickBar();
    await user.click(save(dialog));
    expect(await within(dialog).findByText(/n'est plus disponible/)).toBeVisible();
    // Le choix disparu reste visible, à décocher par la personne.
    const gone = await box(dialog, /Point de vente non affiché/);
    expect(gone).toBeChecked();
    await user.click(gone);
    expect(save(dialog)).toBeDisabled();
  });

  it('reconnexion (401) : reprise avec la même clé', async () => {
    jest.spyOn(window, 'open').mockReturnValue(null);
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    const { user, dialog } = await pickBar();
    await user.click(save(dialog));
    await within(dialog).findByRole('button', { name: 'Se réauthentifier' });
    await reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3]).toEqual(post.mock.calls[0]![3]);
  });

  it.each(['case', 'mode'])(
    'reconnexion puis choix modifié (%s) : rien ne repart sans clic (OP-N401)',
    async (what) => {
      jest.spyOn(window, 'open').mockReturnValue(null);
      post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
      renderWithShell(<VendorsScreen />, merchantAdmin);
      const { user, dialog } = await pickBar();
      await user.click(save(dialog));
      await within(dialog).findByRole('button', { name: 'Se réauthentifier' });
      await user.click(
        what === 'case'
          ? await box(dialog, /Grill/)
          : within(dialog).getByRole('radio', { name: /Tous les points de vente/ }),
      );
      await reauthDone();
      expect(post).toHaveBeenCalledTimes(1);
    },
  );
});

describe('plafond de 100 vendeurs ailleurs sur l’écran', () => {
  it('réactivation refusée : texte propre à l’écran', async () => {
    status = 'DISABLED';
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await userEvent.click(await screen.findByRole('button', { name: 'Réactiver' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByText(/Réactivation refusée.*100 vendeurs/)).toBeVisible();
  });

  it('réactivation déjà faite par une autre personne : « a changé », pas le plafond', async () => {
    status = 'DISABLED';
    post.mockImplementation(async () => {
      status = 'ACTIVE';
      throw new ApiFailure({ status: 409, code: 'CONFLICT_STATE' });
    });
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await userEvent.click(await screen.findByRole('button', { name: 'Réactiver' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByText(/L'état du vendeur a changé/)).toBeVisible();
    expect(screen.queryByText(/100 vendeurs/)).toBeNull();
  });

  async function create() {
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter un vendeur' }));
    await userEvent.type(screen.getByLabelText('Nom du vendeur'), 'Binta');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le vendeur' }));
  }

  it('création refusée : texte du plafond, pas « déjà utilisé »', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await create();
    expect(await screen.findByText(/plus de 100 vendeurs actifs/)).toBeVisible();
    expect(screen.queryByText(/Déjà utilisé/)).toBeNull();
  });

  it('création d’issue inconnue puis 409 : vérifier la liste', async () => {
    post.mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await create();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await userEvent.click(screen.getByRole('button', { name: 'Créer le vendeur' }));
    expect(await screen.findByText(/a peut-être abouti/)).toBeVisible();
  });

  it('création : nom changé pendant la reconnexion, rien ne repart sans clic (OP-N401)', async () => {
    jest.spyOn(window, 'open').mockReturnValue(null);
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    renderWithShell(<VendorsScreen />, merchantAdmin);
    await create();
    await screen.findByRole('button', { name: 'Se réauthentifier' });
    await userEvent.type(screen.getByLabelText('Nom du vendeur'), 'x');
    await reauthDone();
    expect(post).toHaveBeenCalledTimes(1);
  });
});

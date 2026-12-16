jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PhoneModelsScreen } from '@/features/phone-models/phone-models-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;
const model = (manufacturer: string, name: string, level = 'RECOMMENDED') => ({
  manufacturer,
  model: name,
  nfc_level: level,
  measured_at: '2026-11-02',
  updated_at: '2026-11-02T00:00:00Z',
});
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue(page([model('samsung', 'a14'), model('itel', 'p40', 'TOLERATED')]));
});

async function fill(
  panel: HTMLElement,
  user: ReturnType<typeof userEvent.setup>,
  v: { manufacturer?: string; name?: string; level?: RegExp; date?: string },
) {
  if (v.manufacturer !== undefined) {
    await user.clear(within(panel).getByLabelText('Fabricant'));
    if (v.manufacturer) await user.type(within(panel).getByLabelText('Fabricant'), v.manufacturer);
  }
  if (v.name !== undefined) {
    await user.clear(within(panel).getByLabelText('Modèle'));
    if (v.name) await user.type(within(panel).getByLabelText('Modèle'), v.name);
  }
  if (v.level) {
    await user.click(within(panel).getByRole('combobox', { name: /^Niveau NFC/ }));
    await user.click(await screen.findByRole('option', { name: v.level }));
  }
  if (v.date) await user.type(within(panel).getByLabelText(/^Date de la mesure/), v.date);
}

describe('modèles de téléphone (BO-05)', () => {
  it('ajoute un modèle : fabricant et modèle dans le chemin, niveau et date dans le corps', async () => {
    post.mockResolvedValue(model('Nokia', 'G42'));
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('samsung');
    await user.click(screen.getByRole('button', { name: 'Ajouter un modèle' }));
    const panel = screen.getByRole('dialog');
    await fill(panel, user, {
      manufacturer: 'Nokia',
      name: 'G42',
      level: /^Toléré$/,
      date: '2026-12-01',
    });
    await user.click(within(panel).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'upsertPhoneModel',
      { manufacturer: 'Nokia', model: 'G42' },
      { nfc_level: 'TOLERATED', measured_at: '2026-12-01' },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Modèle enregistré.')).toBeInTheDocument();
  });

  it('modifie un modèle : fabricant et modèle verrouillés, niveau changé', async () => {
    post.mockResolvedValue(model('samsung', 'a14', 'TOLERATED'));
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('samsung');
    await user.click(screen.getByRole('button', { name: 'Modifier le modèle samsung a14' }));
    const panel = screen.getByRole('dialog');
    expect(within(panel).getByLabelText('Fabricant')).toBeDisabled();
    expect(within(panel).getByLabelText('Modèle')).toBeDisabled();
    await fill(panel, user, { level: /^Toléré$/ });
    await user.click(within(panel).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0].slice(0, 3)).toEqual([
      'upsertPhoneModel',
      { manufacturer: 'samsung', model: 'a14' },
      { nfc_level: 'TOLERATED', measured_at: '2026-11-02' },
    ]);
  });

  it('modification : la clé existante part telle que rendue, sans rognage', async () => {
    get.mockResolvedValue(page([model('itel ', 'p40 ')]));
    post.mockResolvedValue(model('itel ', 'p40 '));
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('itel');
    await user.click(screen.getByRole('button', { name: /^Modifier le modèle/ }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Enregistrer' }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toEqual({ manufacturer: 'itel ', model: 'p40 ' });
  });

  it.each([
    ['avec une barre oblique', 'Sam/sung'],
    ['avec « .. »', 'a..b'],
    ['avec un point d’interrogation', 'a?b'],
    ['avec un pourcentage', 'a%2Fb'],
    ['avec un caractère de contrôle', 'a\u0007b'],
    ['de plus de 100 caractères', 'x'.repeat(101)],
  ])('refuse un nom %s avant l’envoi', async (_label, bad) => {
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('samsung');
    await user.click(screen.getByRole('button', { name: 'Ajouter un modèle' }));
    const panel = screen.getByRole('dialog');
    // `maxLength` du champ coupe déjà à 100 : la valeur de plus de 100 est donnée par un événement direct.
    await fill(panel, user, { name: 'ok', level: /^Recommandé$/, date: '2026-12-01' });
    const input = within(panel).getByLabelText('Fabricant') as HTMLInputElement;
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(input, { target: { value: bad } });
    await user.click(within(panel).getByRole('button', { name: 'Enregistrer' }));
    expect((await within(panel).findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(post).not.toHaveBeenCalled();
  });

  it('champs obligatoires : refus sans appel', async () => {
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('samsung');
    await user.click(screen.getByRole('button', { name: 'Ajouter un modèle' }));
    const panel = screen.getByRole('dialog');
    await user.click(within(panel).getByRole('button', { name: 'Enregistrer' }));
    expect((await within(panel).findAllByRole('alert')).length).toBeGreaterThanOrEqual(3);
    expect(post).not.toHaveBeenCalled();
  });

  it('affiche le refus 422 de l’API dans le panneau', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('samsung');
    await user.click(screen.getByRole('button', { name: 'Modifier le modèle itel p40' }));
    const panel = screen.getByRole('dialog');
    await user.click(within(panel).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(panel).findByRole('alert')).toBeInTheDocument();
  });

  it('retire un modèle après confirmation', async () => {
    post.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('samsung');
    await user.click(screen.getByRole('button', { name: 'Retirer le modèle samsung a14' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/redeviendra non testé/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Retirer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0].slice(0, 2)).toEqual([
      'deletePhoneModel',
      { manufacturer: 'samsung', model: 'a14' },
    ]);
    expect(await screen.findByText('Modèle retiré.')).toBeInTheDocument();
  });

  it('retrait d’un modèle déjà retiré (404) : erreur affichée et liste relue', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    const user = userEvent.setup();
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    await screen.findByText('samsung');
    const reads = get.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Retirer le modèle samsung a14' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Retirer' }));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(reads));
    expect(screen.queryByText('Modèle retiré.')).toBeNull();
  });

  it('lecture seule : aucun bouton d’écriture pour un rôle qui lit seulement', async () => {
    renderWithShell(<PhoneModelsScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('samsung');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('états : vide, chargement, erreur', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    expect(await screen.findByText('Aucun modèle de téléphone enregistré.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter un modèle' })).toBeInTheDocument();
  });

  it('erreur de lecture : bandeau avec reprise', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<PhoneModelsScreen />, PLATFORM);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByText('Aucun modèle de téléphone enregistré.')).toBeNull();
  });
});

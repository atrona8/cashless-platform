// WP10 / T046 : détail d'un point de vente (`getPointOfSale`) et renommage (`renamePointOfSale`).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PosDetail } from '@/features/merchants/pos-detail';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const POS = '77777777-7777-4777-8777-777777777777';
const PART = '66666666-6666-4666-8666-666666666666';
const pos = (extra: object = {}) => ({
  pos_id: POS,
  operator_id: OP,
  participation_id: PART,
  name: 'Comptoir',
  ...extra,
});
const ui = (roles: readonly ('ORGANIZER_ADMIN' | 'OPERATOR_ADMIN' | 'SUPERVISOR')[]) =>
  renderWithShell(<PosDetail operatorId={OP} posId={POS} />, { roles });

beforeEach(() => {
  jest.resetAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  window.open = jest.fn();
  get.mockResolvedValue(pos());
});

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Renommer' }));
  return screen.findByRole('dialog', { name: 'Renommer le point de vente' });
};

describe('lecture et états', () => {
  it('lit le point de vente par son identifiant ; lecture seule sans bouton', async () => {
    ui(['SUPERVISOR']);
    expect(await screen.findByText('Comptoir')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getPointOfSale', { operator_id: OP, pos_id: POS });
    expect(screen.queryByRole('button', { name: 'Renommer' })).toBeNull();
  });

  it('chargement, erreur avec reprise, 404 « introuvable »', async () => {
    get.mockReturnValue(new Promise(() => undefined));
    const a = ui(['ORGANIZER_ADMIN']);
    expect(screen.getByText('Chargement…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Renommer' })).toBeNull();
    a.unmount();
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    const b = ui(['ORGANIZER_ADMIN']);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    b.unmount();
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    ui(['ORGANIZER_ADMIN']);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
  });
});

describe('renommage', () => {
  it('corps exact {name}, clé d’idempotence, liste relue', async () => {
    const user = userEvent.setup();
    ui(['ORGANIZER_ADMIN']);
    await open(user);
    const name = screen.getByLabelText('Nouveau nom');
    expect(name).toHaveValue('Comptoir');
    await user.clear(name);
    await user.type(name, ' Bar central ');
    post.mockResolvedValue(pos({ name: 'Bar central' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Renommer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('renamePointOfSale');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP, pos_id: POS });
    expect(post.mock.calls[0]![2]).toEqual({ name: 'Bar central' });
    expect(post.mock.calls[0]![3].idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('nom vide : refus local, aucun appel ; même nom : aucun appel', async () => {
    const user = userEvent.setup();
    ui(['ORGANIZER_ADMIN']);
    await open(user);
    await user.clear(screen.getByLabelText('Nouveau nom'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Renommer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/./);
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Nouveau nom'), 'Comptoir');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Renommer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post).not.toHaveBeenCalled();
  });

  it('409 : message, fiche relue, saisie gardée ; 404 : dialogue gardé', async () => {
    const user = userEvent.setup();
    ui(['ORGANIZER_ADMIN']);
    await open(user);
    const name = screen.getByLabelText('Nouveau nom');
    await user.clear(name);
    await user.type(name, 'Bar central');
    const before = get.mock.calls.length;
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Renommer' }));
    expect(await screen.findByText(/La fiche a changé entre-temps/)).toBeVisible();
    expect(screen.getByLabelText('Nouveau nom')).toHaveValue('Bar central');
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
    post.mockRejectedValueOnce(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Renommer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getByLabelText('Nouveau nom')).toHaveValue('Bar central');
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { MediaDetail } from '@/features/media/media-detail';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import { MEDIA_ID, media } from './fixtures';

const get = bffGet as jest.Mock;
// Lectures de la fiche seulement : la lecture du nom du lot (`getMediaBatch`, ObjectLabel) ne compte pas.
const detailReads = () => get.mock.calls.filter((c) => c[0] !== 'getMediaBatch').length;
const post = bffPost as jest.Mock;
const ID = MEDIA_ID;
const detail = (status: string) => ({ ...media(status), status_history: [] });
const PARAMS = { operator_id: DEMO_OPERATOR_ID, media_id: ID };

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue(detail('ACTIVE'));
});

async function open(label: string, opts: Parameters<typeof renderWithShell>[1]) {
  const r = renderWithShell(<MediaDetail mediaId={ID} />, opts);
  fireEvent.click(await screen.findByRole('button', { name: label }));
  return r;
}
const dialog = () => screen.getByRole('dialog');
const confirm = () =>
  fireEvent.click(screen.getByRole('button', { name: /^(Confirmer|Confirm)$/ }));
const type = (v: string) =>
  fireEvent.change(dialog().querySelector('textarea')!, { target: { value: v } });

describe('actions sur un bracelet', () => {
  it('perte : corps { reason } seul, puis récupération sans aucun corps', async () => {
    post.mockResolvedValue(detail('SUSPENDED'));
    await open('Déclarer perdu', { roles: ['CASHIER'] });
    get.mockResolvedValue(detail('SUSPENDED'));
    confirm();
    expect(await screen.findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    type('  perdu au concert ');
    confirm();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]).toEqual([
      'reportMediaLost',
      PARAMS,
      { reason: 'perdu au concert' },
      { idempotencyKey: expect.any(String) },
    ]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // La fiche relue montre le bracelet suspendu : seule alors la récupération est possible (statut de départ).
    fireEvent.click(await screen.findByRole('button', { name: 'Marquer récupéré' }));
    expect(dialog().querySelector('textarea')).toBeNull();
    expect(dialog().textContent).toMatch(/REACTIVATE/);
    confirm();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![0]).toBe('recoverMedia');
    expect(post.mock.calls[1]![2]).toBeUndefined();
    expect(post.mock.calls[1]![3]).toEqual({ idempotencyKey: expect.any(String) });
  });

  it('réintégration : 202 affiche le lien de la demande, le statut ne change pas', async () => {
    get.mockResolvedValue(detail('BLACKLISTED'));
    post.mockResolvedValue({
      approval_request_id: 'dddddddd-0000-4000-8000-000000000001',
      status: 'PENDING',
    });
    await open('Demander la réintégration', { roles: ['SUPERVISOR'] });
    type('erreur de saisie');
    confirm();
    const link = await screen.findByRole('link', { name: 'Ouvrir la demande' });
    expect(link).toHaveAttribute('href', '/fr/approvals/dddddddd-0000-4000-8000-000000000001');
    expect(post.mock.calls[0]![2]).toEqual({ reason: 'erreur de saisie' });
    expect(screen.getAllByText('En liste noire').length).toBeGreaterThan(0);
    expect(detailReads()).toBe(1); // aucun rechargement : rien n'a changé
  });

  it('actions offertes selon le statut du bracelet (passages que la base autorise) et le rôle', async () => {
    const offered = async (status: string) => {
      get.mockResolvedValue(detail(status));
      const r = renderWithShell(<MediaDetail mediaId={ID} />, { roles: ['SUPERVISOR'] });
      await screen.findByRole('heading', { name: 'Historique des statuts' });
      const names = [
        'Déclarer perdu',
        'Mettre en liste noire',
        'Marquer récupéré',
        'Demander la réintégration',
      ].filter((n) => screen.queryByRole('button', { name: n }) !== null);
      r.unmount();
      get.mockClear();
      return names;
    };
    expect(await offered('ACTIVE')).toEqual(['Déclarer perdu', 'Mettre en liste noire']);
    expect(await offered('SUSPENDED')).toEqual(['Mettre en liste noire', 'Marquer récupéré']);
    expect(await offered('BLACKLISTED')).toEqual(['Demander la réintégration']);
    expect(await offered('RETIRED')).toEqual([]);
    get.mockResolvedValue(detail('ACTIVE'));
    renderWithShell(<MediaDetail mediaId={ID} />, { roles: ['CASHIER'] });
    await screen.findByRole('button', { name: 'Déclarer perdu' });
    expect(screen.queryByRole('button', { name: 'Mettre en liste noire' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Demander la réintégration' })).toBeNull();
  });

  it('409 : la fiche est rechargée et le message affiché (FR puis EN)', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await open('Mettre en liste noire', { roles: ['SUPERVISOR'] });
    type('fraude');
    confirm();
    expect(await screen.findByText(/a déjà changé d'état/)).toBeInTheDocument();
    await waitFor(() => expect(detailReads()).toBe(2));
  });

  it('409 en anglais', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await open('Blacklist', { roles: ['SUPERVISOR'], locale: 'en' });
    type('fraud');
    confirm();
    expect(await screen.findByText(/already changed state/i)).toBeInTheDocument();
  });

  it('motif de 400 sous le champ ; REAUTH_REQUIRED puis reprise avec la même clé', async () => {
    const open_ = jest.spyOn(window, 'open').mockReturnValue(null);
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce(detail('SUSPENDED'));
    await open('Déclarer perdu', { roles: ['CASHIER'] });
    type('perdu');
    confirm();
    await waitFor(() => expect(open_).toHaveBeenCalled());
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'bo-reauth-done' },
        origin: window.location.origin,
      }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3]).toEqual(post.mock.calls[0]![3]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    open_.mockRestore();
  });
});

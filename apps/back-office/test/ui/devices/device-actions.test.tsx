jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { DeviceActions } from '@/features/devices/device-actions';
import { DeviceDetail } from '@/features/devices/device-detail';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ID = '00000000-0000-4000-8000-000000000001';
const detail = (status: string) => ({
  device_id: ID,
  serial: 'SN-1',
  kind: 'POS',
  app_mode: 'CATALOG_POS',
  os: 'ANDROID',
  personal_phone: false,
  nfc_enabled: true,
  nfc_level: 'TOLERATED',
  status,
  status_reason: null,
  enrolled_at: '2026-12-01T10:00:00Z',
  device_model: { manufacturer: 'Tecno', model: 'Spark' },
  status_history: [],
});
const REASON = 'Terminal perdu pendant le festival';

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

async function open(status: string, opts?: Parameters<typeof renderWithShell>[1]) {
  get.mockResolvedValue(detail(status));
  const r = renderWithShell(<DeviceDetail deviceId={ID} />, opts);
  await screen.findByRole('heading', { name: /SN-1/ });
  return r;
}
// Le bloc « import de journal » (SUP-04) s'ajoute aux terminaux révoqués : ses boutons ne sont pas des actions.
const actionButtons = () =>
  screen
    .queryAllByRole('button')
    .filter((b) => !/^(Rafraîchir|Réessayer)$/.test(b.textContent ?? ''));
const btn = (name: RegExp | string) => screen.getByRole('button', { name });

describe('actions sur un terminal', () => {
  it('ACTIF : suspendre envoie le motif, bloque 9 caractères, affiche le statut rendu', async () => {
    const user = userEvent.setup();
    const { queryClient } = await open('ACTIVE');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Suspendre',
      'Révoquer',
    ]);
    await user.click(btn('Suspendre'));
    await user.type(screen.getByLabelText('Motif (obligatoire)'), '123456789');
    await user.click(screen.getAllByRole('button', { name: 'Suspendre' })[1]!);
    expect(post).not.toHaveBeenCalled();
    expect(
      await screen.findByText('Le motif doit comporter au moins 10 caractères.'),
    ).toBeVisible();
    post.mockResolvedValue(detail('SUSPENDED'));
    await user.clear(screen.getByLabelText('Motif (obligatoire)'));
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await user.click(screen.getAllByRole('button', { name: 'Suspendre' })[1]!);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'suspendDevice',
      { device_id: ID },
      { reason: REASON },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Suspendu')).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Réactiver',
      'Révoquer',
    ]);
    expect(queryClient.getQueryData(['getDevice', ID])).toEqual(detail('SUSPENDED'));
  });

  it('SUSPENDU : réactiver', async () => {
    const user = userEvent.setup();
    await open('SUSPENDED');
    post.mockResolvedValue(detail('ACTIVE'));
    await user.click(btn('Réactiver'));
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await user.click(screen.getAllByRole('button', { name: 'Réactiver' })[1]!);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        'reactivateDevice',
        { device_id: ID },
        { reason: REASON },
        expect.any(Object),
      ),
    );
    expect(await screen.findByText('Actif')).toBeInTheDocument();
  });

  it('RÉVOQUÉ ou statut inconnu : aucune action, mention définitive', async () => {
    await open('REVOKED');
    expect(actionButtons()).toHaveLength(0);
    expect(screen.getByText(/révocation définitive/)).toBeInTheDocument();
  });

  it('statut inconnu : aucune action', async () => {
    await open('WEIRD');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('rôle sans droit : aucune action', async () => {
    // `getDevice` est déjà réservé aux deux rôles qui peuvent écrire : on monte la barre seule.
    renderWithShell(<DeviceActions deviceId={ID} status="ACTIVE" />, { roles: ['CASHIER'] });
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('révoquer : avertissement avant le champ, bouton destructeur, un seul appel, clé stable', async () => {
    const user = userEvent.setup();
    await open('ACTIVE');
    await user.click(btn('Révoquer'));
    const dialog = screen.getByRole('dialog');
    const warning = screen.getByText(/Cette révocation est définitive/);
    const field = screen.getByLabelText('Motif (obligatoire)');
    expect(warning.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dialog).toContainElement(warning);
    const confirm = screen.getByRole('button', { name: 'Révoquer définitivement' });
    expect(confirm.className).toMatch(/red|destructive/);
    await user.type(field, REASON);
    post.mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    await user.click(confirm);
    await screen.findByText('Impossible de joindre le serveur. Vérifiez votre connexion.');
    post.mockResolvedValueOnce(detail('REVOKED'));
    await user.click(confirm);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0]![3].idempotencyKey).toBe(post.mock.calls[1]![3].idempotencyKey);
    expect(post.mock.calls[1]![0]).toBe('revokeDevice');
    expect(await screen.findByText(/aucune action possible/)).toBeInTheDocument();
    expect(actionButtons()).toHaveLength(0);
  });

  it('une seconde action utilise une autre clé', async () => {
    const user = userEvent.setup();
    await open('ACTIVE');
    post.mockRejectedValue(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    for (const name of ['Suspendre', 'Révoquer']) {
      await user.click(btn(name));
      await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
      await user.click(
        screen.getAllByRole('button', { name: /^(Suspendre|Révoquer définitivement)$/ }).at(-1)!,
      );
      await screen.findByText('Impossible de joindre le serveur. Vérifiez votre connexion.');
      await user.click(screen.getByRole('button', { name: 'Annuler' }));
    }
    expect(post.mock.calls[0]![3].idempotencyKey).not.toBe(post.mock.calls[1]![3].idempotencyKey);
  });

  it('409 CONFLICT_STATE : fiche rechargée, statut réel affiché', async () => {
    const user = userEvent.setup();
    await open('ACTIVE');
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    get.mockResolvedValue(detail('REVOKED'));
    await user.click(btn('Suspendre'));
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await user.click(screen.getAllByRole('button', { name: 'Suspendre' })[1]!);
    expect(await screen.findByText('Révoqué')).toBeInTheDocument();
    expect(get.mock.calls.filter((c) => c[0] === 'getDevice')).toHaveLength(2);
    expect(actionButtons()).toHaveLength(0);
  });

  it('erreurs du contrat : 404, 403 et VALIDATION_FAILED sous le champ, en FR puis EN', async () => {
    const user = userEvent.setup();
    const fr = await open('ACTIVE');
    post.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    await user.click(btn('Suspendre'));
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await user.click(screen.getAllByRole('button', { name: 'Suspendre' })[1]!);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
    fr.unmount();
    await open('ACTIVE', { locale: 'en' });
    post.mockRejectedValue(
      new ApiFailure({
        status: 400,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/reason', message: 'too short' }],
      }),
    );
    await user.click(btn('Suspend'));
    await user.type(screen.getByLabelText('Reason (required)'), REASON);
    await user.click(screen.getAllByRole('button', { name: 'Suspend' })[1]!);
    expect(await screen.findByText('too short')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /SN-1/ })).toBeInTheDocument();
  });

  it('REAUTH_REQUIRED : invite, reprise avec la même clé et le même motif', async () => {
    const user = userEvent.setup();
    const opened = jest.spyOn(window, 'open').mockReturnValue(null);
    await open('ACTIVE');
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce(detail('SUSPENDED'));
    await user.click(btn('Suspendre'));
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await user.click(screen.getAllByRole('button', { name: 'Suspendre' })[1]!);
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![2]).toEqual({ reason: REASON });
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByText('Suspendu')).toBeInTheDocument();
    opened.mockRestore();
  });
});

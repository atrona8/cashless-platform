jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ClosingScreen } from '@/features/closing/closing-track';
import { nextStatus } from '@/features/closing/status-transition';
import { renderWithShell } from '../support/render';
import { APPROVAL, EVENT_ID, NOT_MET, getImpl, world, type World } from './fixtures';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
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

async function open(w: World, opts: Parameters<typeof renderWithShell>[1] = {}) {
  get.mockImplementation(getImpl(w));
  const user = userEvent.setup();
  const r = renderWithShell(<ClosingScreen eventId={EVENT_ID} />, opts);
  await screen.findByText("Changement d'état").catch(() => null);
  return { user, ...r };
}

describe('états proposés (cycle du contrat, 6 états)', () => {
  it.each([
    ['DRAFT', 'LIVE'],
    ['LIVE', 'CLOSING'],
    ['CLOSING', 'RECONCILING'],
    ['RECONCILING', 'SETTLING'],
    ['SETTLING', 'CLOSED'],
  ] as const)('%s propose %s', (from, to) => {
    expect(nextStatus(from)).toBe(to);
  });
  it('CLOSED : aucun état suivant', async () => {
    expect(nextStatus('CLOSED')).toBeUndefined();
    await open(world({ status: 'CLOSED' }));
    expect(await screen.findByText(/aucun état suivant/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Passer à/ })).toBeNull();
  });
});

describe('transition', () => {
  it("affiche l'état suivant et les conditions rendues par l'API", async () => {
    await open(world({ status: 'SETTLING', conditions: [NOT_MET] }));
    expect(await screen.findByText('État suivant proposé : Clos')).toBeInTheDocument();
    expect(screen.getByText('Les étapes de clôture ne sont pas toutes faites')).toBeInTheDocument();
    expect(screen.getByText('Non remplie')).toBeInTheDocument();
  });

  it("200 : l'état est relu depuis l'API", async () => {
    const w = world({ status: 'RECONCILING' });
    const { user } = await open(w);
    await user.click(await screen.findByRole('button', { name: 'Passer à « Règlement »' }));
    post.mockImplementation(async () => {
      w.status = 'SETTLING';
      return { event_id: EVENT_ID, name: 'Festival Test', status: 'SETTLING' };
    });
    await user.click(screen.getByRole('button', { name: 'Confirmer le passage à « Règlement »' }));
    expect(
      await screen.findByText("L'état de l'événement est maintenant : Règlement."),
    ).toBeInTheDocument();
    expect(post.mock.calls[0]![0]).toBe('transitionEventStatus');
    expect(post.mock.calls[0]![2]).toEqual({ to: 'SETTLING' });
    // L'état relu change l'écran : la piste devient exécutable.
    expect((await screen.findAllByRole('button', { name: /Ouvrir l'étape/ })).length).toBe(6);
  });

  it("202 : en attente avec lien, état inchangé à l'écran", async () => {
    const { user } = await open(world({ status: 'DRAFT' }));
    await user.click(await screen.findByRole('button', { name: 'Passer à « En cours »' }));
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL, status: 'PENDING' });
    await user.click(screen.getByRole('button', { name: 'Confirmer le passage à « En cours »' }));
    expect(await screen.findByText(/en attente d'une seconde personne/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    expect(screen.queryByText(/L'état de l'événement est maintenant/)).toBeNull();
    expect(screen.getByText("État de l'événement : Brouillon")).toBeInTheDocument();
  });

  it.each([409, 422])('%i : la condition manquante est nommée', async (status) => {
    const { user } = await open(world({ status: 'LIVE' }));
    await user.click(await screen.findByRole('button', { name: 'Passer à « Fin des ventes »' }));
    post.mockRejectedValueOnce(
      new ApiFailure({
        status,
        code: 'CLOSING_CONDITION_NOT_MET',
        detail: 'Appareils non synchronisés',
      }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Confirmer le passage à « Fin des ventes »' }),
    );
    expect(
      await screen.findByText('Condition non remplie : Appareils non synchronisés'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/maintenant/)).toBeNull();
  });

  it("réauthentification récente, même clé d'idempotence (NFR-002)", async () => {
    const opened = jest.spyOn(window, 'open').mockReturnValue(null);
    const { user } = await open(world({ status: 'LIVE' }));
    await user.click(await screen.findByRole('button', { name: 'Passer à « Fin des ventes »' }));
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce({ event_id: EVENT_ID, status: 'CLOSING' });
    await user.click(
      screen.getByRole('button', { name: 'Confirmer le passage à « Fin des ventes »' }),
    );
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByText(/maintenant : Fin des ventes/)).toBeInTheDocument();
    opened.mockRestore();
  });

  it("annuler n'écrit rien", async () => {
    const { user } = await open(world({ status: 'LIVE' }));
    await user.click(await screen.findByRole('button', { name: 'Passer à « Fin des ventes »' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(post).not.toHaveBeenCalled();
  });

  it('autre rôle : accès refusé, aucune écriture', async () => {
    await open(world({ status: 'LIVE' }), { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Passer à/ })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('textes en anglais, aucun attribut style', async () => {
    const { container } = await open(world({ status: 'LIVE' }), { locale: 'en' });
    expect(
      await screen.findByRole('button', { name: 'Move to "End of sales"' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Proposed next state: End of sales')).toBeInTheDocument();
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });
});

describe("clé d'idempotence de la transition", () => {
  async function ready() {
    const o = await open(world({ status: 'LIVE' }));
    await o.user.click(await screen.findByRole('button', { name: 'Passer à « Fin des ventes »' }));
    return o;
  }
  const confirm = () =>
    screen.getByRole('button', { name: 'Confirmer le passage à « Fin des ventes »' });
  const OK = { event_id: EVENT_ID, status: 'CLOSING' };

  it.each([409, 422])('%i définitif : nouvelle clé, message conservé', async (status) => {
    const { user } = await ready();
    post.mockRejectedValueOnce(
      new ApiFailure({ status, code: 'CLOSING_CONDITION_NOT_MET', detail: 'Appareils' }),
    );
    await user.click(confirm());
    expect(await screen.findByText('Condition non remplie : Appareils')).toBeInTheDocument();
    post.mockResolvedValueOnce(OK);
    await user.click(confirm());
    await screen.findByText(/maintenant : Fin des ventes/);
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it.each([
    ['5xx', new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' })],
    ['réseau', new ApiFailure({ status: 0, code: 'NETWORK_ERROR' })],
  ])('%s : même clé', async (_n, failure) => {
    const { user } = await ready();
    post.mockRejectedValueOnce(failure);
    await user.click(confirm());
    await screen.findByRole('alert');
    post.mockResolvedValueOnce(OK);
    await user.click(confirm());
    await screen.findByText(/maintenant/);
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it("pas de double envoi pendant l'envoi", async () => {
    const { user } = await ready();
    let release: (v: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => (release = r)));
    await user.dblClick(confirm());
    expect(post).toHaveBeenCalledTimes(1);
    release(OK);
    await screen.findByText(/maintenant/);
  });
});

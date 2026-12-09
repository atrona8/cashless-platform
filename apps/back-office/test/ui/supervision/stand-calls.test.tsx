jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { StandCallScreen } from '@/features/supervision/stand-call-screen';
import { CALLS_REFRESH_MS, sortActiveCalls } from '@/features/supervision/stand-calls-card';
import { SupervisionScreen } from '@/features/supervision/supervision-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import type { StaffProfile } from '@/lib/api/types';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
const CALL = 'cccccccc-0000-4000-8000-000000000001';
const sup: StaffProfile = {
  user_id: '22222222-2222-4222-8222-222222222222',
  display_name: 'Superviseur',
  operator_id: DEMO_OPERATOR_ID,
  assignments: [{ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT }],
};
const page = (data: unknown[], has_more = false) => ({ data, has_more, next_cursor: null });
const call = (over: Record<string, unknown> = {}) => ({
  call_id: CALL,
  event_id: EVENT,
  device_id: 'dddddddd-0000-4000-8000-000000000001',
  device_serial: 'SN-01',
  pos_id: 'pppppppp-0000-4000-8000-000000000001',
  pos_name: 'Bar Nord',
  reason: 'TERMINAL',
  note: null,
  status: 'OPEN',
  created_at: new Date(Date.now() - 4.5 * 60000).toISOString(),
  taken_by: null,
  taken_by_name: null,
  taken_at: null,
  closed_by: null,
  closed_at: null,
  outcome: null,
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe('carte des appels (SUP-01)', () => {
  it('trie les appels en attente avant les pris, le plus ancien en tête, sans les clos', () => {
    const sorted = sortActiveCalls([
      call({ call_id: 'a', status: 'TAKEN', created_at: '2026-12-01T10:00:00Z' }),
      call({ call_id: 'b', status: 'OPEN', created_at: '2026-12-01T10:05:00Z' }),
      call({ call_id: 'c', status: 'OPEN', created_at: '2026-12-01T10:01:00Z' }),
      call({ call_id: 'd', status: 'CLOSED', created_at: '2026-12-01T09:00:00Z' }),
    ] as never);
    expect(sorted.map((c) => c.call_id)).toEqual(['c', 'b', 'a']);
  });

  it("montre l'attente, le nom de qui a pris l'appel, un lien vers SUP-02, en tête de page", async () => {
    get.mockImplementation(async (op: string) =>
      op === 'listEventStandCalls'
        ? page([
            call({ call_id: 'x1', status: 'TAKEN', taken_by_name: 'Awa Diop', pos_name: 'Grill' }),
            call(),
          ])
        : page([]),
    );
    const { container } = renderWithShell(<SupervisionScreen />, { profile: sup });
    expect(await screen.findByText('En attente depuis 4 min')).toBeInTheDocument();
    expect(screen.getByText('Pris par Awa Diop')).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: "Ouvrir l'appel" });
    expect(links[0]!.getAttribute('href')).toBe(`/fr/supervision/calls/${CALL}`);
    expect(get).toHaveBeenCalledWith(
      'listEventStandCalls',
      expect.objectContaining({ event_id: EVENT }),
    );
    const heads = Array.from(container.querySelectorAll('h2')).map((h) => h.textContent);
    expect(heads[0]).toBe('Appels des stands');
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('se rafraîchit toutes les 5 secondes', async () => {
    expect(CALLS_REFRESH_MS).toBe(5000);
    jest.useFakeTimers();
    try {
      get.mockImplementation(async () => page([]));
      renderWithShell(<SupervisionScreen />, { profile: sup });
      const count = () =>
        get.mock.calls.filter(([op]: [string]) => op === 'listEventStandCalls').length;
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
      });
      const before = count();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(5100);
      });
      expect(count()).toBeGreaterThan(before);
    } finally {
      jest.useRealTimers();
    }
  });

  it('une erreur de la carte ne masque pas les autres', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listEventStandCalls') throw new ApiFailure({ status: 503, code: 'UNAVAILABLE' });
      return page([]);
    });
    renderWithShell(<SupervisionScreen />, { profile: sup });
    expect(await screen.findByText('Vendeurs bloqués : 0')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /réessayer/i })).toBeInTheDocument();
  });
});

describe('appel SUP-02', () => {
  it("prend l'appel avec une clé d'idempotence", async () => {
    get.mockResolvedValue(call({ note: '<b>aide</b>' }));
    post.mockResolvedValue(call({ status: 'TAKEN', taken_by_name: 'Superviseur' }));
    const { container } = renderWithShell(<StandCallScreen callId={CALL} />, { profile: sup });
    expect(await screen.findByText('Bar Nord')).toBeInTheDocument();
    expect(screen.getByText('<b>aide</b>')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir le terminal' }).getAttribute('href')).toContain(
      '/fr/devices/dddddddd',
    );
    expect(screen.getByRole('link', { name: 'Voir le personnel bloqué' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Prendre en charge' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [op, params, body, opts] = post.mock.calls[0];
    expect([op, params, body]).toEqual(['takeStandCall', { call_id: CALL }, undefined]);
    expect(opts.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByRole('button', { name: "Clore l'appel" })).toBeInTheDocument();
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('un conflit nomme le collègue (texte du détail)', async () => {
    get.mockResolvedValue(call());
    post.mockRejectedValue(
      new ApiFailure({
        status: 409,
        code: 'CONFLICT',
        detail: 'Appel déjà pris par Awa Diop à 10:02.',
      }),
    );
    renderWithShell(<StandCallScreen callId={CALL} />, { profile: sup });
    fireEvent.click(await screen.findByRole('button', { name: 'Prendre en charge' }));
    expect(await screen.findByText('Appel déjà pris par Awa Diop à 10:02.')).toBeInTheDocument();
  });

  it('clôt avec un résultat choisi, sans « annulé par le stand »', async () => {
    get.mockResolvedValue(
      call({ status: 'TAKEN', taken_by_name: 'Superviseur', taken_at: new Date().toISOString() }),
    );
    post.mockResolvedValue(call({ status: 'CLOSED', outcome: 'RESOLVED' }));
    renderWithShell(<StandCallScreen callId={CALL} />, { profile: sup });
    const select = await screen.findByRole('combobox', { name: "Résultat de l'appel" });
    await userEvent.click(select);
    const labels = within(await screen.findByRole('listbox'))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(labels).not.toContain('Annulé par le stand');
    expect(labels).toHaveLength(4);
    const button = screen.getByRole('button', { name: "Clore l'appel" });
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByRole('option', { name: 'Résolu' }));
    fireEvent.click(button);
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0].slice(0, 3)).toEqual([
      'closeStandCall',
      { call_id: CALL },
      { outcome: 'RESOLVED' },
    ]);
  });

  it("lecture seule pour l'administrateur de l'organisateur : aucun bouton d'écriture", async () => {
    get.mockResolvedValue(call());
    renderWithShell(<StandCallScreen callId={CALL} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Bar Nord')).toBeInTheDocument();
    expect(screen.getByText(/Lecture seule/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Prendre en charge' })).toBeNull();
    expect(screen.queryByRole('button', { name: "Clore l'appel" })).toBeNull();
  });

  it('appel inconnu : page introuvable', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<StandCallScreen callId={CALL} />, { profile: sup });
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Prendre en charge' })).toBeNull();
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { focusManager } from '@tanstack/react-query';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import {
  REQUESTS_REFRESH_MS,
  SaleReversalRequestsScreen,
} from '@/features/sale-reversal-requests/sale-reversal-requests-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import type { StaffProfile } from '@/lib/api/types';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
const REQ = 'aaaaaaaa-0000-4000-8000-000000000001';
const sup: StaffProfile = {
  user_id: '22222222-2222-4222-8222-222222222222',
  display_name: 'Superviseur',
  operator_id: DEMO_OPERATOR_ID,
  assignments: [{ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT }],
};
const page = (data: unknown[], has_more = false) => ({ data, has_more, next_cursor: null });
const request = (over: Record<string, unknown> = {}) => ({
  request_id: REQ,
  transaction_id: 'bbbbbbbb-0000-4000-8000-000000000001',
  status: 'PENDING',
  reason: 'INPUT_ERROR',
  note: '<b>mauvais prix</b>',
  refusal_reason: null,
  decided_by_name: null,
  created_at: new Date(Date.now() - 7.5 * 60000).toISOString(),
  decided_at: null,
  device_id: 'dddddddd-0000-4000-8000-000000000001',
  pos_id: 'pppppppp-0000-4000-8000-000000000001',
  vendor_display_name: 'Awa Diop',
  amount: 2500,
  currency: 'XOF',
  sale_recorded_at: '2026-12-10T09:00:00Z',
  reversal_tx_id: null,
  ...over,
});
const serve = (rows: unknown[]) => get.mockImplementation(async () => page(rows));

beforeEach(() => jest.clearAllMocks());

describe('SUP-08 : file des demandes', () => {
  it('mène aux ventes de l’événement, d’où une annulation se demande (UX-068)', async () => {
    serve([]);
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    expect(
      await screen.findByRole('link', { name: 'Demander l’annulation d’une vente' }),
    ).toHaveAttribute('href', `/fr/sales?eventId=${EVENT}`);
  });

  it('montre la vente, le vendeur, le montant, le motif et l’attente ; lit la file de l’événement', async () => {
    serve([request()]);
    const { container } = renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, {
      profile: sup,
    });
    expect(await screen.findByText('Awa Diop')).toBeInTheDocument();
    expect(screen.getByText('Erreur de saisie')).toBeInTheDocument();
    expect(screen.getByText('Note : <b>mauvais prix</b>')).toBeInTheDocument(); // texte, jamais du HTML
    expect(screen.getByText('7 min')).toBeInTheDocument();
    expect(screen.getByText(/2[\s  ]?500/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listEventSaleReversalRequests',
      expect.objectContaining({ event_id: EVENT, status: undefined }),
    );
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('se rafraîchit toutes les 5 secondes', async () => {
    expect(REQUESTS_REFRESH_MS).toBe(5000);
    jest.useFakeTimers();
    try {
      serve([]);
      renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
      });
      const before = get.mock.calls.length;
      await act(async () => {
        await jest.advanceTimersByTimeAsync(5100);
      });
      expect(get.mock.calls.length).toBeGreaterThan(before);
    } finally {
      jest.useRealTimers();
    }
  });

  it('onglet caché : la file ne se relit plus ; elle reprend quand l’onglet revient', async () => {
    jest.useFakeTimers();
    try {
      serve([]);
      renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
      });
      focusManager.setFocused(false); // onglet caché (refetchIntervalInBackground: false)
      const hiddenFrom = get.mock.calls.length;
      await act(async () => {
        await jest.advanceTimersByTimeAsync(REQUESTS_REFRESH_MS * 4 + 100);
      });
      expect(get.mock.calls.length).toBe(hiddenFrom);
      focusManager.setFocused(true);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(REQUESTS_REFRESH_MS + 100);
      });
      expect(get.mock.calls.length).toBeGreaterThan(hiddenFrom);
    } finally {
      focusManager.setFocused(undefined);
      jest.useRealTimers();
    }
  });

  it('valide : dialogue destructif, appel avec clé d’idempotence, file relue', async () => {
    serve([request()]);
    post.mockResolvedValue(request({ status: 'VALIDATED' }));
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Cette action est définitive.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: "Valider l'annulation" }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [op, params, body, opts] = post.mock.calls[0];
    expect([op, params, body]).toEqual([
      'validateSaleReversalRequest',
      { request_id: REQ },
      undefined,
    ]);
    expect(opts.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByText('Demande validée : la vente est annulée.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('valide : sans authentification récente, invite à se réauthentifier', async () => {
    serve([request()]);
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: "Valider l'annulation" }));
    expect(
      await within(dialog).findByRole('button', { name: 'Se réauthentifier' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['CONFLICT_STATE', "Cet élément a déjà changé d'état. Rechargez la page."],
    ['ALREADY_REVERSED', 'Cette vente a déjà été annulée.'],
    ['EVENT_CLOSING', "L'événement est en cours de clôture."],
  ])('valide : refus de l’API %s expliqué dans le dialogue', async (code, text) => {
    serve([request()]);
    post.mockRejectedValue(new ApiFailure({ status: 409, code }));
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: "Valider l'annulation" }));
    expect(await within(dialog).findByText(text)).toBeInTheDocument();
  });

  it('refuse : motif obligatoire de 10 à 200 caractères, aucun appel sinon', async () => {
    serve([request()]);
    post.mockResolvedValue(request({ status: 'REFUSED' }));
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    fireEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Refuser la demande' });
    fireEvent.click(confirm); // vide
    expect(post).not.toHaveBeenCalled();
    await userEvent.type(within(dialog).getByRole('textbox'), 'trop court');
    fireEvent.click(confirm); // 10 caractères exactement : accepté
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    post.mockClear();
  });

  it('refuse : 9 caractères refusés sans appel, motif de 10 envoyé tel quel', async () => {
    serve([request()]);
    post.mockResolvedValue(request({ status: 'REFUSED' }));
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    fireEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'neuf cars');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refuser la demande' }));
    expect(
      await within(dialog).findByText('Le motif doit faire entre 10 et 200 caractères.'),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.type(within(dialog).getByRole('textbox'), 'x');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refuser la demande' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0].slice(0, 3)).toEqual([
      'refuseSaleReversalRequest',
      { request_id: REQ },
      { refusal_reason: 'neuf carsx' },
    ]);
    expect(await screen.findByText('Demande refusée.')).toBeInTheDocument();
  });

  it.each([['ORGANIZER_ADMIN'], ['OPERATOR_ADMIN']] as const)(
    'lecture seule pour %s : aucun bouton de décision',
    async (role) => {
      serve([request()]);
      renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { roles: [role] });
      expect(await screen.findByText('Awa Diop')).toBeInTheDocument();
      expect(screen.getByText(/Lecture seule/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Valider' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Refuser' })).toBeNull();
    },
  );

  it('une demande décidée n’a pas de bouton ; un refus automatique est expliqué', async () => {
    serve([
      request({
        status: 'REFUSED',
        refusal_reason: 'ALREADY_REVERSED',
        decided_at: '2026-12-10T10:00:00Z',
      }),
    ]);
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    expect(
      await screen.findByText('Refus automatique : la vente était déjà annulée.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Valider' })).toBeNull();
  });

  it('le filtre d’état est une liste de choix transmise à l’API', async () => {
    serve([]);
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { profile: sup });
    await userEvent.click(await screen.findByRole('combobox', { name: 'État' }));
    await userEvent.click(screen.getByRole('option', { name: 'En attente' }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        'listEventSaleReversalRequests',
        expect.objectContaining({ status: 'PENDING' }),
      ),
    );
  });

  it('un rôle sans droit de lecture ne voit pas l’écran', () => {
    renderWithShell(<SaleReversalRequestsScreen eventId={EVENT} />, { roles: ['PERSONALIZER'] });
    expect(get).not.toHaveBeenCalled();
  });
});

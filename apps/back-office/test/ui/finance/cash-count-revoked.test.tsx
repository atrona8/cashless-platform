// ADR-422 : comptage au back-office d'une caisse dont le terminal est révoqué, et de celle-là seulement.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CashSessionPage } from '@/features/finance/cash-session-page';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';
import { EVENT_ID, routeGet } from './support';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const CS = '66666666-6666-4666-8666-666666666666';
const DEVICE = '55555555-5555-4555-8555-555555555555';
const session = (over: Record<string, unknown> = {}) => ({
  cash_session_id: CS,
  cash_account_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  device_id: DEVICE,
  status: 'OPEN',
  opened_by: '88888888-8888-4888-8888-888888888888',
  opened_at: '2026-12-12T20:00:00Z',
  closed_at: null,
  closed_by: null,
  counted_amount: null,
  expected_amount: null,
  difference: null,
  cash_close_transaction_id: null,
  cash_diff_anomaly_id: null,
  last_count: null,
  other_lines: null,
  ...over,
});
type Role = 'SUPERVISOR' | 'CASHIER' | 'ORGANIZER_ADMIN';
const show = async (status: string, roles: Role[] = ['SUPERVISOR'], over = {}) => {
  routeGet(get, { getCashSession: session(over), getDevice: { device_id: DEVICE, status } });
  renderWithShell(<CashSessionPage eventId={EVENT_ID} cashSessionId={CS} />, { roles });
  await screen.findByText('Détail de la session');
  await act(async () => undefined);
};
const TITLE = 'Compter la caisse sans le terminal';
const cash = () => screen.findByLabelText(/Espèces comptées/);
const send = () => userEvent.click(screen.getByRole('button', { name: 'Enregistrer le comptage' }));

beforeEach(() => jest.clearAllMocks());

describe('comptage d’une caisse au terminal révoqué', () => {
  it('révoqué, superviseur : espèces et moyens envoyés, sans théorique ; un autre doit fermer', async () => {
    await show('REVOKED');
    post.mockResolvedValue(session());
    await userEvent.type(await cash(), '1500');
    await userEvent.type(screen.getByLabelText('Wave'), '700');
    await send();
    expect(post).toHaveBeenCalledWith(
      'countCashSession',
      { cash_session_id: CS },
      {
        counted_amount: 1500,
        counted_at: expect.stringMatching(/^\d{4}-.*Z$/),
        other_totals: [{ other_method: 'WAVE', amount: 700 }],
      },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText(/Un autre superviseur peut maintenant/)).toBeInTheDocument();
    expect(screen.queryByText(/Comptez d’abord la caisse au terminal/)).toBeNull();
  });

  it('caisse vide : zéro est admis ; montant vide ou illisible : aucun envoi', async () => {
    await show('REVOKED');
    await cash();
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Saisissez un montant/);
    await userEvent.type(await cash(), '12x');
    await send();
    expect(post).not.toHaveBeenCalled();
    post.mockResolvedValue(session());
    await userEvent.clear(await cash());
    await userEvent.type(await cash(), '0');
    await send();
    expect(post.mock.calls[0]![2]).toMatchObject({ counted_amount: 0 });
    expect(post.mock.calls[0]![2]).not.toHaveProperty('other_totals');
  });

  it('« 00 » vaut zéro ; la remarque s’arrête à 200 caractères, borne de l’API', async () => {
    await show('REVOKED');
    post.mockResolvedValue(session());
    expect(screen.getByLabelText(/Remarque/)).toHaveAttribute('maxlength', '200');
    await userEvent.type(await cash(), '00');
    await send();
    expect(post.mock.calls[0]![2]).toMatchObject({ counted_amount: 0 });
  });

  it('coupure réseau : le second essai porte la même clé et le même corps', async () => {
    await show('REVOKED');
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }))
      .mockResolvedValueOnce(session());
    await userEvent.type(await cash(), '10');
    await send();
    await new Promise((r) => setTimeout(r, 5));
    await send();
    expect(post.mock.calls[1]!.slice(2)).toEqual(post.mock.calls[0]!.slice(2));
  });

  it.each(['ACTIVE', 'SUSPENDED'])('terminal %s : pas de formulaire', async (status) => {
    await show(status);
    expect(await screen.findByText(/Comptez d’abord la caisse au terminal/)).toBeInTheDocument();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('organisateur : pas de formulaire', async () => {
    await show('REVOKED', ['ORGANIZER_ADMIN']);
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('session fermée : pas de formulaire', async () => {
    await show('REVOKED', ['SUPERVISOR'], { status: 'CLOSED' });
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('409 : raison affichée ; REAUTH_REQUIRED : reprise avec la même clé et le même corps', async () => {
    jest.spyOn(window, 'open').mockReturnValue(null);
    await show('REVOKED');
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }))
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce(session());
    await userEvent.type(await cash(), '10');
    await send();
    expect(await screen.findByText(/Comptage refusé/)).toBeInTheDocument();
    await send();
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'bo-reauth-done' },
        }),
      );
    });
    expect(await screen.findByText(/Comptage enregistré/)).toBeInTheDocument();
    expect(post.mock.calls[2]!.slice(2)).toEqual(post.mock.calls[1]!.slice(2));
  });
});

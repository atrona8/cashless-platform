// WP10 / T044 : modifier la fiche d'un commerçant (`updateMerchant`, OPERATOR_ADMIN et ORGANIZER_ADMIN).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});
jest.mock('@/features/staff/entity-admins', () => ({ EntityAdmins: () => null }));
jest.mock('@/features/merchants/catalog-panel', () => ({ CatalogPanel: () => null }));

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PointsOfSaleScreen } from '@/features/merchants/pos-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EV = '44444444-4444-4444-8444-444444444444';
const MCH = '55555555-5555-4555-8555-555555555555';
const PART = '66666666-6666-4666-8666-666666666666';
const merchant = (extra: object = {}) => ({
  merchant_id: MCH,
  operator_id: OP,
  legal_name: 'Bar du Fleuve',
  country_code: 'SN',
  tax_id: null,
  created_at: '2026-12-01T09:00:00Z',
  ...extra,
});
const participation = {
  participation_id: PART,
  operator_id: OP,
  event_id: EV,
  merchant_id: MCH,
  link_type: 'EXTERNAL',
  payout_to: MCH,
  pitch_fee_mode: 'DEDUCT_OR_DEBT',
  pitch_fee: 5000,
  pitch_fee_reference: null,
  account_id: MCH,
};

function serve(over: Record<string, unknown> = {}): void {
  const data: Record<string, unknown> = {
    getParticipation: participation,
    getMerchant: merchant(),
    getEvent: { event_id: EV, currency: 'XOF' },
    listPointsOfSale: { data: [], has_more: false },
    ...over,
  };
  get.mockImplementation((op: string) =>
    Promise.resolve(data[op] ?? { data: [], has_more: false }),
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  window.open = jest.fn();
  serve();
});

const screenFor = (
  roles: readonly ('OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'SUPERVISOR' | 'MERCHANT_ADMIN')[],
) => renderWithShell(<PointsOfSaleScreen eventId={EV} participationId={PART} />, { roles });
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Modifier le commerçant' }));
  return screen.findByRole('dialog', { name: 'Modifier le commerçant' });
};

describe('écriture', () => {
  it.each([['OPERATOR_ADMIN' as const], ['ORGANIZER_ADMIN' as const]])(
    '%s : seul le champ changé part, avec une clé d’idempotence',
    async (role) => {
      const user = userEvent.setup();
      screenFor([role]);
      await open(user);
      await user.type(screen.getByLabelText('Identifiant fiscal (facultatif)'), ' SN-42 ');
      post.mockResolvedValue(merchant({ tax_id: 'SN-42' }));
      await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
      await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
      expect(post.mock.calls[0]![0]).toBe('updateMerchant');
      expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP, merchant_id: MCH });
      expect(post.mock.calls[0]![2]).toEqual({ tax_id: 'SN-42' });
      expect(post.mock.calls[0]![3].idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    },
  );

  it('409 : message, fiche relue, saisie gardée', async () => {
    const user = userEvent.setup();
    screenFor(['ORGANIZER_ADMIN']);
    await open(user);
    await user.type(screen.getByLabelText('Identifiant fiscal (facultatif)'), 'X1');
    const before = get.mock.calls.filter((c) => c[0] === 'getMerchant').length;
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/La fiche a changé entre-temps/)).toBeVisible();
    expect(screen.getByLabelText('Identifiant fiscal (facultatif)')).toHaveValue('X1');
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getMerchant').length).toBeGreaterThan(before),
    );
  });

  it('422 : refus sous le champ ; rien de changé : aucun appel', async () => {
    const user = userEvent.setup();
    screenFor(['ORGANIZER_ADMIN']);
    await open(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post).not.toHaveBeenCalled();
    await open(user);
    await user.type(screen.getByLabelText('Identifiant fiscal (facultatif)'), 'X1');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/tax_id', message: 'refus' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/./);
  });
});

describe('droits et états', () => {
  it('lecture seule : un rôle sans droit de lecture ne voit ni fiche ni bouton, aucun appel', async () => {
    screenFor(['SUPERVISOR']);
    await screen.findByText('Participation');
    expect(screen.queryByText('Fiche du commerçant')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Modifier le commerçant' })).toBeNull();
    expect(get.mock.calls.some((c) => c[0] === 'getMerchant')).toBe(false);
  });

  it('lecture seule : MERCHANT_ADMIN lit la fiche, sans bouton de modification', async () => {
    screenFor(['MERCHANT_ADMIN']);
    expect(await screen.findByText('Bar du Fleuve')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier le commerçant' })).toBeNull();
  });

  it('chargement, erreur et 404 de la fiche', async () => {
    get.mockImplementation((op: string) =>
      op === 'getMerchant'
        ? new Promise(() => undefined)
        : Promise.resolve(
            op === 'getParticipation' ? participation : { data: [], has_more: false },
          ),
    );
    const a = screenFor(['ORGANIZER_ADMIN']);
    await screen.findByText('Fiche du commerçant');
    expect(screen.getByText('Chargement…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier le commerçant' })).toBeNull();
    a.unmount();
    serve({});
    const real = get.getMockImplementation()!;
    get.mockImplementation((op: string) =>
      op === 'getMerchant'
        ? Promise.reject(new ApiFailure({ status: 500, code: 'INTERNAL' }))
        : real(op),
    );
    const b = screenFor(['ORGANIZER_ADMIN']);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    b.unmount();
    get.mockImplementation((op: string) =>
      op === 'getMerchant'
        ? Promise.reject(new ApiFailure({ status: 404, code: 'NOT_FOUND' }))
        : real(op),
    );
    screenFor(['ORGANIZER_ADMIN']);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
  });

  it('404 à l’écriture (autre prestataire) : dialogue gardé, saisie gardée', async () => {
    const user = userEvent.setup();
    screenFor(['OPERATOR_ADMIN']);
    await open(user);
    await user.type(screen.getByLabelText('Identifiant fiscal (facultatif)'), 'X1');
    post.mockRejectedValueOnce(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(screen.getByLabelText('Identifiant fiscal (facultatif)')).toHaveValue('X1');
  });
});

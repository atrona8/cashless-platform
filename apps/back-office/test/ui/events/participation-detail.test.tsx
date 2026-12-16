// WP10 / T045 : détail d'une participation (`getParticipation`) et modification (`updateParticipation`, 202 possible).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ParticipationDetail, participationPatch } from '@/features/events/participation-detail';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EV = '44444444-4444-4444-8444-444444444444';
const MCH = '55555555-5555-4555-8555-555555555555';
const PART = '66666666-6666-4666-8666-666666666666';
const APPROVAL = '99999999-9999-4999-8999-999999999999';
const participation = (extra: object = {}) => ({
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
  ...extra,
});
const ui = (roles: readonly ('ORGANIZER_ADMIN' | 'OPERATOR_ADMIN' | 'SUPERVISOR')[]) =>
  renderWithShell(<ParticipationDetail operatorId={OP} eventId={EV} participationId={PART} />, {
    roles,
  });

beforeEach(() => {
  jest.resetAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  window.open = jest.fn();
  get.mockImplementation((op: string) =>
    Promise.resolve(
      op === 'getParticipation' ? participation() : { event_id: EV, currency: 'XOF' },
    ),
  );
});

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Modifier la participation' }));
  return screen.findByRole('dialog', { name: 'Modifier la participation' });
};

describe('lecture', () => {
  it('lit la participation par son identifiant et la rend', async () => {
    ui(['SUPERVISOR']);
    expect(await screen.findByText('Externe (versé au commerçant)')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getParticipation', {
      operator_id: OP,
      participation_id: PART,
    });
    expect(screen.getByText(/5\s?000/)).toBeInTheDocument();
    // Lecture seule : un rôle que le contrat n'autorise pas n'a aucun bouton.
    expect(screen.queryByRole('button', { name: 'Modifier la participation' })).toBeNull();
  });

  it('chargement, erreur avec reprise, 404 « introuvable »', async () => {
    get.mockReturnValue(new Promise(() => undefined));
    const a = ui(['ORGANIZER_ADMIN']);
    expect(screen.getByText('Chargement…')).toBeInTheDocument();
    a.unmount();
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    const b = ui(['ORGANIZER_ADMIN']);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    b.unmount();
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    ui(['ORGANIZER_ADMIN']);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
  });

  it('référence absente : tiret (état vide)', async () => {
    ui(['ORGANIZER_ADMIN']);
    const label = await screen.findByText("Référence du paiement d'avance");
    expect(label.parentElement).toHaveTextContent('—');
  });
});

describe('écriture', () => {
  it('envoie le seul champ changé ; la référence ne part que pour PREPAID', async () => {
    const user = userEvent.setup();
    ui(['ORGANIZER_ADMIN']);
    await open(user);
    const fee = screen.getByLabelText(/Droit de place \(francs/);
    await user.clear(fee);
    await user.type(fee, '7000');
    post.mockResolvedValue(participation({ pitch_fee: 7000 }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('updateParticipation');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP, participation_id: PART });
    expect(post.mock.calls[0]![2]).toEqual({ pitch_fee: 7000 });
    expect(post.mock.calls[0]![3].idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('participationPatch : référence ignorée hors PREPAID, vidée en null', () => {
    const p = participation({ pitch_fee_mode: 'PREPAID', pitch_fee_reference: 'R1' }) as never;
    expect(participationPatch(p, { pitch_fee_mode: 'PREPAID', pitch_fee: 5000 })).toEqual({
      pitch_fee_reference: null,
    });
    expect(participationPatch(p, { pitch_fee_mode: 'DEDUCT_CAPPED', pitch_fee: 5000 })).toEqual({
      pitch_fee_mode: 'DEDUCT_CAPPED',
    });
  });

  it('202 : demande en attente d’une seconde personne, jamais présentée comme appliquée', async () => {
    const user = userEvent.setup();
    ui(['ORGANIZER_ADMIN']);
    await open(user);
    const fee = screen.getByLabelText(/Droit de place \(francs/);
    await user.clear(fee);
    await user.type(fee, '7000');
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    const before = get.mock.calls.filter((c) => c[0] === 'getParticipation').length;
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/en attente d'une seconde personne/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    // La fiche n'est pas relue comme modifiée.
    expect(get.mock.calls.filter((c) => c[0] === 'getParticipation').length).toBe(before);
    expect(screen.getByText(/5\s?000/)).toBeInTheDocument();
  });

  it('409 : message, participation relue, saisie gardée', async () => {
    const user = userEvent.setup();
    ui(['ORGANIZER_ADMIN']);
    await open(user);
    const fee = screen.getByLabelText(/Droit de place \(francs/);
    await user.clear(fee);
    await user.type(fee, '7000');
    const before = get.mock.calls.filter((c) => c[0] === 'getParticipation').length;
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/La fiche a changé entre-temps/)).toBeVisible();
    expect(screen.getByLabelText(/Droit de place \(francs/)).toHaveValue('7000');
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getParticipation').length).toBeGreaterThan(
        before,
      ),
    );
  });

  it('422 : refus sous le champ ; 404 : dialogue et saisie gardés ; rien changé : aucun appel', async () => {
    const user = userEvent.setup();
    ui(['ORGANIZER_ADMIN']);
    await open(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post).not.toHaveBeenCalled();
    await open(user);
    const fee = screen.getByLabelText(/Droit de place \(francs/);
    await user.clear(fee);
    await user.type(fee, '9');
    post.mockRejectedValueOnce(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText(/Droit de place \(francs/)).toHaveValue('9');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/pitch_fee', message: 'refus' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/./);
  });
});

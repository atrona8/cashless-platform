// Mission RS (ADR-351) : les deux seuils de l'événement, sous les plafonds du prestataire (bornes montrées).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OPERATOR_KEYS, ORGANIZER_KEYS, updateBody } from '@/features/event-settings/diff';
import { EventSettings } from '@/features/event-settings/event-settings';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';
import { EVENT, EVENT_ID } from './support';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PROOF = 'Paiement « Autre » : preuve exigée au-delà de';
const SUPERVISOR = 'Paiement « Autre » : superviseur exigé au-delà de';
const v = (value: unknown) => ({ value });

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) =>
    op === 'getEvent'
      ? { ...EVENT, status: 'DRAFT' }
      : op === 'getResolvedEventConfig'
        ? {
            other_payment_proof_threshold: v(10000),
            other_payment_supervisor_threshold: v(50000),
            other_payment_proof_threshold_cap: v(20000),
            other_payment_supervisor_threshold_cap: v(null),
          }
        : { data: [] },
  );
});

async function openMoney() {
  renderWithShell(<EventSettings eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
  await userEvent.click(await screen.findByRole('tab', { name: 'Argent' }));
}
const save = () =>
  userEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
async function type(label: string, value: string) {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, value);
}

describe('seuils des paiements « Autre »', () => {
  it('valeurs résolues et borne du prestataire montrées, liées au champ', async () => {
    await openMoney();
    const proof = screen.getByLabelText(PROOF);
    expect(proof).toHaveValue('10000');
    expect(proof).toHaveAccessibleDescription(/Maximum fixé par le prestataire : 20\s?000/);
    expect(screen.getByLabelText(SUPERVISOR)).toHaveAccessibleDescription(
      'Aucun maximum fixé par le prestataire.',
    );
  });

  it('envoi : les seules clés modifiées, jamais une clé du prestataire ni un plafond', async () => {
    post.mockResolvedValue({});
    await openMoney();
    await type(PROOF, '15000');
    await save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({ other_payment_proof_threshold: 15000 });
  });

  it.each(['abc', '-5', '1.5'])('« %s » : refusé sans appel', async (value) => {
    await openMoney();
    await type(SUPERVISOR, value);
    await save();
    expect(await screen.findByText(/nombre entier/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('au-dessus du plafond : envoyé, puis le refus de l’API est affiché (jamais deviné)', async () => {
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        violations: [
          {
            field: '/other_payment_proof_threshold',
            rule: 'CEILING',
            limit: 20000,
            source: 'operator',
          },
        ],
      }),
    );
    await openMoney();
    await type(PROOF, '30000');
    await save();
    expect(
      await screen.findByText(/Valeur refusée \(CEILING\), limite : 20000/),
    ).toBeInTheDocument();
  });

  it('les seuils sont à l’organisateur seul', () => {
    const initial = { other_payment_proof_threshold: 1, tap_replay_window_seconds: 1 };
    const current = { other_payment_proof_threshold: 2, tap_replay_window_seconds: 2 };
    expect(updateBody(initial, current, 'ORGANIZER')).toEqual({ other_payment_proof_threshold: 2 });
    expect(updateBody(initial, current, 'OPERATOR')).toEqual({ tap_replay_window_seconds: 2 });
    expect(ORGANIZER_KEYS).toContain('other_payment_supervisor_threshold');
    for (const key of OPERATOR_KEYS) expect(key).not.toMatch(/other_payment/);
  });
});

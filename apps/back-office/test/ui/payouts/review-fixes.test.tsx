// WP16, retouches de relecture : droits lus sur toutes les pages, 409 de validation, saisies oubliées à la
// déconnexion, noms lus par la plateforme dans le justificatif.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PayoutsTab } from '@/features/finance/payouts-tab';
import { forgetOwnEntries, isOwnEntry, rememberOwnEntry } from '@/features/payouts/entered-results';
import { PlatformPayouts } from '@/features/payouts/platform-payouts';
import { renderWithShell, DEMO_OPERATOR_ID } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from '../finance/support';
import type { FinanceEvent } from '@/features/finance/use-finance-event';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EV = {
  ...EVENT,
  operator_id: DEMO_OPERATOR_ID,
  funds_model: 'PLATFORM',
} as unknown as FinanceEvent;
const PLT = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;
const OPE = { roles: ['OPERATOR_ADMIN'] } as const;

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  window.sessionStorage.clear();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

const right = (party_id: string, party_kind: string) => ({
  party_id,
  party_kind,
  currency: 'XOF',
  net_claim: 5000,
  pending_payouts: 0,
  available: 5000,
});
const merchants = (from: number) =>
  Array.from({ length: 50 }, (_, i) => right(`m-${from + i}`, 'MERCHANT'));
const more = (data: object[], cursor: string) =>
  page(data, { has_more: true, next_cursor: cursor });

describe('droits sur plus d’une page', () => {
  const serve = (entitlements: (p?: Record<string, unknown>) => unknown) =>
    routeGet(get, { listPayouts: page([]), listPayoutEntitlements: entitlements });

  it('la ligne de la plateforme est trouvée en deuxième page', async () => {
    serve((p) => (p?.cursor ? page([right('plat', 'PLATFORM')]) : more(merchants(0), 'c1')));
    renderWithShell(<PayoutsTab event={EV} />, OPE);
    const ask = screen.getByRole('button', { name: 'Demander un lot' });
    await waitFor(() => expect(ask).toBeEnabled(), { timeout: 4000 });
    await userEvent.click(ask);
    expect(within(screen.getByRole('dialog')).getByDisplayValue('Plateforme')).toBeInTheDocument();
  });

  it('deuxième page en échec : pas de demande partielle, c’est dit', async () => {
    serve((p) =>
      p?.cursor
        ? new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' })
        : more(merchants(0), 'c1'),
    );
    renderWithShell(<PayoutsTab event={EV} />, OPE);
    expect(
      await screen.findByText(/liste des droits est incomplète/, {}, { timeout: 10000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Demander un lot' })).toBeDisabled();
  });

  it('lecture bornée : au-delà, la demande reste fermée et c’est dit', async () => {
    let n = 0;
    serve(() => more([right(`m-${n}`, 'MERCHANT')], `c${++n}`));
    renderWithShell(<PayoutsTab event={EV} />, OPE);
    expect(
      await screen.findByText(/liste des droits est incomplète/, {}, { timeout: 10000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Demander un lot' })).toBeDisabled();
    expect(get.mock.calls.filter((c) => c[0] === 'listPayoutEntitlements')).toHaveLength(20);
  });
});

const prepared = {
  payout_id: 'po-1',
  ledger_id: LEDGER_ID,
  approval_request_id: null,
  beneficiary_party_id: DEMO_OPERATOR_ID,
  amount: 750000,
  currency: 'XOF',
  method: 'BANK_TRANSFER',
  status: 'PREPARED',
  initiated_at: '2027-03-01T10:00:00Z',
  initiated_by: '00000000-0000-0000-0000-000000000000',
  approved_by: null,
  due_date: '2027-03-04',
};

it('409 à la validation : le message couvre aussi la clôture inachevée', async () => {
  routeGet(get, { listPayouts: page([prepared]) });
  post.mockRejectedValue(new ApiFailure({ status: 409, code: 'PAYOUT_TRANSITION_REFUSED' }));
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Valider' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Valider' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /étapes de clôture de l'événement ne sont pas toutes terminées/,
  );
});

it('saisies retenues : par personne, effacées sans toucher au reste', () => {
  rememberOwnEntry('a', 'po', 1);
  rememberOwnEntry('b', 'po', 2);
  window.sessionStorage.setItem('autre', 'x');
  expect(isOwnEntry('b', 'po', 1)).toBe(false);
  forgetOwnEntries();
  expect(isOwnEntry('a', 'po', 1)).toBe(false);
  expect(isOwnEntry('b', 'po', 2)).toBe(false);
  expect(window.sessionStorage.getItem('autre')).toBe('x');
});

it('justificatif vu par la plateforme : commerçant et organisateur nommés', async () => {
  routeGet(get, {
    listOperators: page([{ operator_id: DEMO_OPERATOR_ID, legal_name: 'Presta SA' }]),
    listEvents: page([EV]),
    listPayouts: page([prepared]),
    getOperator: { legal_name: 'Presta SA' },
    getMerchant: { legal_name: 'Chez Fatou' },
    getOrganizer: { legal_name: 'Orga Dakar' },
    getOperatorPayoutJustification: {
      total: 3,
      lines: [
        { party_id: 'mm', party_kind: 'MERCHANT', account_code: 'A', amount: 1 },
        { party_id: 'oo', party_kind: 'ORGANIZER', account_code: 'B', amount: 2 },
      ],
    },
  });
  renderWithShell(<PlatformPayouts />, PLT);
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Presta SA' }));
  await userEvent.click(await screen.findByRole('combobox', { name: 'Événement' }));
  await userEvent.click(await screen.findByRole('option', { name: EVENT.name }));
  await userEvent.click(await screen.findByRole('button', { name: 'Justificatif' }));
  expect(await screen.findByText(/Chez Fatou/)).toBeInTheDocument();
  expect(await screen.findByText(/Orga Dakar/)).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith('getMerchant', {
    operator_id: DEMO_OPERATOR_ID,
    merchant_id: 'mm',
  });
});

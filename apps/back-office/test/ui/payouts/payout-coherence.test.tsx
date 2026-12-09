// WP20 : l'écran des versements propose seulement ce que l'API acceptera (rôle selon le bénéficiaire, ADR-204).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { FinancePage } from '@/features/finance/finance-page';
import { navigationSpies } from '../support/navigation';
import { makeProfile, renderWithShell } from '../support/render';
import { EVENT_ID, page, routeGet } from '../finance/support';

const mockGet = bffGet as jest.Mock;
const MERCHANT = 'aaaaaaaa-0000-4000-8000-000000000001';
const OPERATOR = 'aaaaaaaa-0000-4000-8000-000000000002';
const PLATFORM = 'aaaaaaaa-0000-4000-8000-000000000003';
const UNKNOWN = 'dddddddd-0000-4000-8000-000000000004';
const ME = makeProfile().user_id;
const OTHER = '99999999-9999-4999-8999-999999999999';

const ent = (party_id: string, party_kind: string) => ({
  party_id,
  party_kind,
  currency: 'XOF',
  net_claim: 100000,
  pending_payouts: 0,
  available: 100000,
});
const row = (payout_id: string, beneficiary_party_id: string, batch: string, extra = {}) => ({
  payout_id,
  approval_request_id: batch,
  beneficiary_party_id,
  amount: 1000,
  currency: 'XOF',
  method: 'WAVE',
  status: 'INITIATED',
  external_reference: null,
  failure_reason: null,
  initiated_at: '2026-12-13T10:00:00Z',
  initiated_by: OTHER,
  approved_by: OTHER,
  ...extra,
});
const ENTITLEMENTS = [
  ent(MERCHANT, 'MERCHANT'),
  ent(OPERATOR, 'OPERATOR'),
  ent(PLATFORM, 'PLATFORM'),
];
const PAYOUTS = [
  row('b0000000-0000-4000-8000-000000000001', MERCHANT, 'c0000000-0000-4000-8000-000000000001'),
  row('b0000000-0000-4000-8000-000000000002', OPERATOR, 'c0000000-0000-4000-8000-000000000002'),
  row('b0000000-0000-4000-8000-000000000003', PLATFORM, 'c0000000-0000-4000-8000-000000000003'),
  row('b0000000-0000-4000-8000-000000000004', UNKNOWN, 'c0000000-0000-4000-8000-000000000004'),
];

beforeEach(() => {
  mockGet.mockReset();
  navigationSpies.search = 'tab=payouts';
  routeGet(mockGet, {
    listPayoutEntitlements: page(ENTITLEMENTS),
    listPayouts: page(PAYOUTS),
    getMerchant: { merchant_id: MERCHANT, legal_name: 'Chez Awa' },
  });
});

/** Ligne du tableau des versements (celle qui porte des actions) dont le bénéficiaire porte ce texte. */
const rowOf = async (text: RegExp | string): Promise<HTMLElement> => {
  await screen.findAllByText(text);
  const rows = (await screen.findAllByRole('row')).filter(
    (r) =>
      within(r).queryByRole('button', { name: 'Confirmer le virement' }) !== null &&
      (typeof text === 'string' ? r.textContent!.includes(text) : text.test(r.textContent!)),
  );
  expect(rows).toHaveLength(1);
  return rows[0]!;
};

describe('versements : rôle selon le bénéficiaire', () => {
  test('OPERATOR_ADMIN : désactivé sur un commerçant avec la raison, actif sur prestataire et plateforme', async () => {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    const merchant = await rowOf(/Chez Awa/);
    const confirmMerchant = within(merchant).getByRole('button', { name: 'Confirmer le virement' });
    expect(confirmMerchant).toBeDisabled();
    expect(
      within(merchant).getAllByText(/Réservé à l'administrateur de l'organisateur/),
    ).toHaveLength(2); // confirmation et export
    expect(confirmMerchant).toHaveAccessibleDescription(
      /Réservé à l'administrateur de l'organisateur/,
    );
    // L'export du lot suit la même règle.
    expect(within(merchant).getByRole('button', { name: 'Exporter le lot' })).toBeDisabled();

    const platform = await rowOf('Plateforme');
    expect(within(platform).getByRole('button', { name: 'Confirmer le virement' })).toBeEnabled();
    expect(within(platform).getByRole('button', { name: 'Exporter le lot' })).toBeEnabled();
  });

  test('ORGANIZER_ADMIN : désactivé sur le prestataire et la plateforme, actif sur le commerçant', async () => {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    const merchant = await rowOf(/Chez Awa/);
    expect(within(merchant).getByRole('button', { name: 'Confirmer le virement' })).toBeEnabled();
    const platform = await rowOf('Plateforme');
    expect(within(platform).getByRole('button', { name: 'Confirmer le virement' })).toBeDisabled();
    expect(
      within(platform).getAllByText(/Réservé à l'administrateur du prestataire/).length,
    ).toBeGreaterThan(0);
  });

  test('bénéficiaire absent des droits : désactivé, « rôle non déterminable », identifiant en 8 caractères', async () => {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    const unknown = await rowOf('dddddddd');
    expect(within(unknown).getByRole('button', { name: 'Confirmer le virement' })).toBeDisabled();
    expect(within(unknown).getAllByText(/Rôle non déterminable/).length).toBeGreaterThan(0);
    expect(screen.queryByText(UNKNOWN)).toBeNull();
  });

  test('le bénéficiaire est affiché par son nom, plus par son identifiant entier', async () => {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findAllByText(/Chez Awa/)).not.toHaveLength(0);
    expect(screen.queryByText(MERCHANT)).toBeNull();
    expect(screen.getAllByText('Plateforme').length).toBeGreaterThan(0);
  });

  test('lot mixte : l’export exige les deux rôles', async () => {
    const batch = 'c0000000-0000-4000-8000-0000000000ff';
    routeGet(mockGet, {
      listPayoutEntitlements: page(ENTITLEMENTS),
      listPayouts: page([
        row('b0000000-0000-4000-8000-0000000000a1', MERCHANT, batch),
        row('b0000000-0000-4000-8000-0000000000a2', OPERATOR, batch),
      ]),
      getMerchant: { merchant_id: MERCHANT, legal_name: 'Chez Awa' },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    const merchant = await rowOf(/Chez Awa/);
    expect(within(merchant).getByRole('button', { name: 'Exporter le lot' })).toBeDisabled();
    expect(within(merchant).getByRole('button', { name: 'Confirmer le virement' })).toBeDisabled();
  });

  test('demande de lot : seuls les bénéficiaires dont le rôle est tenu sont proposés', async () => {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Demander un lot' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Bénéficiaire' }));
    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining('OPERATOR'),
      expect.stringContaining('PLATFORM'),
    ]);
  });

  test('demande de lot : aucun bénéficiaire du rôle tenu, bouton désactivé avec la raison', async () => {
    routeGet(mockGet, {
      listPayoutEntitlements: page([ent(MERCHANT, 'MERCHANT')]),
      listPayouts: page([]),
      getMerchant: { merchant_id: MERCHANT, legal_name: 'Chez Awa' },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    const button = await screen.findByRole('button', { name: 'Demander un lot' });
    await screen.findAllByText(/Chez Awa/);
    expect(button).toBeDisabled();
    expect(screen.getByText(/Aucun bénéficiaire dont vous tenez le rôle/)).toBeVisible();
  });

  test('confirmation : qui a préparé le lot ne peut pas déclarer un échec (l’option est absente)', async () => {
    routeGet(mockGet, {
      listPayoutEntitlements: page([ent(MERCHANT, 'MERCHANT')]),
      listPayouts: page([
        row(
          'b0000000-0000-4000-8000-0000000000b1',
          MERCHANT,
          'c0000000-0000-4000-8000-0000000000b1',
          {
            initiated_by: ME,
          },
        ),
      ]),
      getMerchant: { merchant_id: MERCHANT, legal_name: 'Chez Awa' },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Confirmer le virement' }));
    expect(
      screen.getByText(/Un échec ne peut être déclaré par la personne qui a préparé/),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('combobox', { name: 'Résultat' }));
    const list = within(screen.getByRole('listbox'));
    expect(list.queryByRole('option', { name: 'Échoué' })).toBeNull();
    expect(list.getByRole('option', { name: 'Payé' })).toBeInTheDocument();
  });
});

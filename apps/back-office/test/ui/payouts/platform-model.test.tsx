// WP16 (ADR-413, ADR-418, ADR-420) : versements d'un grand livre dont la plateforme encaisse les fonds. La
// plateforme agit, le prestataire lit (et demande la redevance ou le compte légal), l'organisateur ne voit rien.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PayoutsTab } from '@/features/finance/payouts-tab';
import { PlatformPayouts } from '@/features/payouts/platform-payouts';
import { renderWithShell, DEMO_OPERATOR_ID } from '../support/render';
import { EVENT, LEDGER_ID, page, routeGet } from '../finance/support';
import type { FinanceEvent } from '@/features/finance/use-finance-event';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;

const ME = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const PLATFORM_PARTY = '44444444-4444-4444-8444-444444444444';
const EV = {
  ...EVENT,
  operator_id: DEMO_OPERATOR_ID,
} as unknown as FinanceEvent;

const PLT = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;
const OPE = { roles: ['OPERATOR_ADMIN'] } as const;

const payout = (extra: object) => ({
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
  ...extra,
});

const serve = (rows: object[], extra: Record<string, unknown> = {}) =>
  routeGet(get, { listPayouts: page(rows), listPayoutEntitlements: page([]), ...extra });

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

const button = (name: string) => screen.queryByRole('button', { name });

test('plateforme : versement préparé avec échéance, Valider et Bloquer', async () => {
  serve([payout({})]);
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  expect(await screen.findByText('Préparé', { selector: 'span' })).toBeInTheDocument();
  expect(screen.getByText(/750\s000\sFCFA/)).toBeInTheDocument();
  expect(screen.getByText(/04\/03\/2027|4 mars 2027/)).toBeInTheDocument();
  expect(button('Valider')).toBeInTheDocument();
  expect(button('Bloquer')).toBeInTheDocument();
  expect(button('Demander un lot')).not.toBeInTheDocument();
  expect(get.mock.calls.some((c) => c[0] === 'listPayoutEntitlements')).toBe(false);
});

test('valider : confirmation avec montant et devise, puis POST sans corps utile', async () => {
  serve([payout({})]);
  post.mockResolvedValue(payout({ status: 'INITIATED', approved_by: ME }));
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Valider' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText(/750\s000\sFCFA/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(await screen.findByText('Versement validé.')).toBeInTheDocument();
  expect(post).toHaveBeenCalledWith(
    'validatePayout',
    { payout_id: 'po-1' },
    {},
    { idempotencyKey: expect.any(String) },
  );
});

test('bloquer : motif obligatoire ; débloquer sur un versement bloqué avec son motif', async () => {
  serve([payout({})]);
  post.mockResolvedValue(payout({ status: 'BLOCKED' }));
  const first = renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Bloquer' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Bloquer' }));
  expect(post).not.toHaveBeenCalled();
  await userEvent.type(within(dialog).getByRole('textbox'), 'Pièce manquante');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Bloquer' }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      'blockPayout',
      { payout_id: 'po-1' },
      { reason: 'Pièce manquante' },
      { idempotencyKey: expect.any(String) },
    ),
  );
  first.unmount();
  serve([payout({ status: 'BLOCKED', blocked_reason: 'Pièce manquante' })]);
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  expect(await screen.findByText(/Motif du blocage : Pièce manquante/)).toBeInTheDocument();
  expect(button('Débloquer')).toBeInTheDocument();
  expect(button('Valider')).not.toBeInTheDocument();
});

test('saisir un résultat : jamais annoncé comme appliqué ; la personne qui saisit ne valide pas', async () => {
  const before = payout({ status: 'INITIATED', approved_by: OTHER });
  const after = { ...before, result_entry_no: 1, external_reference: 'VIR-9' };
  serve([before]);
  post.mockImplementation(() => {
    serve([after]);
    return Promise.resolve(after);
  });
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Saisir le résultat' }));
  const dialog = screen.getByRole('dialog');
  expect(
    within(dialog).getByText(/Rien n'est appliqué tant qu'une autre personne/),
  ).toBeInTheDocument();
  await userEvent.type(within(dialog).getByLabelText('Référence externe'), 'VIR-9');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(
    await screen.findByText(/il reste à faire valider par une autre personne/),
  ).toBeInTheDocument();
  expect(
    await screen.findByText(/pas encore appliqué : payé \(référence VIR-9\)/),
  ).toBeInTheDocument();
  expect(post).toHaveBeenCalledWith(
    'confirmPayout',
    { payout_id: 'po-1' },
    { outcome: 'CONFIRMED', external_reference: 'VIR-9' },
    { idempotencyKey: expect.any(String) },
  );
  expect(button('Valider le résultat')).not.toBeInTheDocument();
  expect(screen.getByText(/Vous avez saisi ce résultat/)).toBeInTheDocument();
  expect(button('Refuser la saisie')).toBeInTheDocument();
});

const pendingPaid = payout({
  status: 'INITIATED',
  approved_by: OTHER,
  result_entry_no: 3,
  external_reference: 'VIR-9',
});

test('valider le résultat : le numéro de saisie lu part dans le corps', async () => {
  serve([pendingPaid]);
  post.mockResolvedValue({ ...pendingPaid, status: 'CONFIRMED' });
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  expect(button('Saisir le résultat')).not.toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Valider le résultat' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText(/VIR-9/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Valider le résultat' }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      'validatePayoutResult',
      { payout_id: 'po-1' },
      { result_entry_no: 3 },
      { idempotencyKey: expect.any(String) },
    ),
  );
});

test('refuser la saisie : motif et numéro de saisie lu', async () => {
  serve([pendingPaid]);
  post.mockResolvedValue(pendingPaid);
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Refuser la saisie' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByRole('textbox'), 'Mauvaise référence');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Refuser la saisie' }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      'rejectPayoutResult',
      { payout_id: 'po-1' },
      { result_entry_no: 3, reason: 'Mauvaise référence' },
      { idempotencyKey: expect.any(String) },
    ),
  );
});

test.each([
  ['PAYOUT_TRANSITION_REFUSED', /ce versement a changé/],
  ['PAYOUT_SAME_PERSON', /la personne qui a saisi le résultat ne peut pas le valider/],
])('409 %s : message, liste rechargée avant toute nouvelle action', async (code, message) => {
  serve([pendingPaid]);
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Valider le résultat' }));
  let release: (v: unknown) => void = () => undefined;
  post.mockImplementation(() => {
    get.mockImplementation(() => new Promise((r) => (release = r)));
    return Promise.reject(new ApiFailure({ status: 409, code }));
  });
  const calls = get.mock.calls.length;
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Valider le résultat' }),
  );
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(calls));
  // Tant que la saisie n'est pas relue, aucune action n'est proposée.
  expect(button('Valider le résultat')).not.toBeInTheDocument();
  expect(button('Refuser la saisie')).not.toBeInTheDocument();
  release(page([{ ...pendingPaid, result_entry_no: 4 }]));
  expect(await screen.findByRole('button', { name: 'Refuser la saisie' })).toBeInTheDocument();
});

const pendingFailed = payout({
  status: 'INITIATED',
  approved_by: ME,
  result_entry_no: 1,
  failure_reason: 'Compte fermé',
});

test('échec saisi sur un versement que j’ai validé : refuser puis ressaisir', async () => {
  serve([pendingFailed]);
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  expect(
    await screen.findByText(/Refusez la saisie puis saisissez-la vous-même/),
  ).toBeInTheDocument();
  expect(button('Valider le résultat')).not.toBeInTheDocument();
  expect(button('Refuser la saisie')).toBeInTheDocument();
});

test('échec : un 403 de l’API explique aussi « refuser puis ressaisir »', async () => {
  serve([{ ...pendingFailed, approved_by: OTHER }]);
  post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Valider le résultat' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Valider le résultat' }),
  );
  expect(
    await screen.findByText(/Refusez la saisie puis saisissez-la vous-même/),
  ).toBeInTheDocument();
});

test.each([
  ['PREPARED', {}],
  ['BLOCKED', { blocked_reason: 'Pièce manquante' }],
  ['INITIATED', { approved_by: OTHER }],
  ['INITIATED', { approved_by: OTHER, result_entry_no: 1, external_reference: 'VIR-9' }],
])(
  'prestataire : %s, lecture seule, aucun bouton d’écriture du versement',
  async (status, extra) => {
    serve([payout({ status, ...extra })]);
    renderWithShell(<PayoutsTab event={EV} />, OPE);
    expect(await screen.findByText(/750\s000\sFCFA/)).toBeInTheDocument();
    for (const name of [
      'Valider',
      'Bloquer',
      'Débloquer',
      'Saisir le résultat',
      'Confirmer le virement',
      'Valider le résultat',
      'Refuser la saisie',
      'Exporter le lot',
    ])
      expect(button(name)).not.toBeInTheDocument();
    if ('blocked_reason' in extra)
      expect(screen.getByText(/Motif du blocage : Pièce manquante/)).toBeInTheDocument();
  },
);

test('organisateur : ni versements ni droits, aucun appel', () => {
  renderWithShell(<PayoutsTab event={EV} />, { roles: ['ORGANIZER_ADMIN'] });
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalled();
});

test('compte légal : nommé, jamais montré comme le prestataire ; export du lot par le prestataire', async () => {
  serve([
    payout({
      status: 'INITIATED',
      beneficiary_party_id: null,
      approval_request_id: 'ar-1',
      approved_by: OTHER,
    }),
  ]);
  renderWithShell(<PayoutsTab event={EV} />, OPE);
  expect(await screen.findByText('Compte légal')).toBeInTheDocument();
  expect(button('Exporter le lot')).toBeInTheDocument();
  expect(button('Justificatif')).not.toBeInTheDocument();
});

test('demande du prestataire : ligne du compte légal sans bénéficiaire, jamais « versé »', async () => {
  serve([], {
    listPayoutEntitlements: page([
      {
        party_id: DEMO_OPERATOR_ID,
        party_kind: 'OPERATOR',
        currency: 'XOF',
        net_claim: 750000,
        pending_payouts: 0,
        available: 750000,
      },
      {
        party_id: PLATFORM_PARTY,
        party_kind: 'PLATFORM',
        currency: 'XOF',
        net_claim: 5000,
        pending_payouts: 0,
        available: 5000,
      },
    ]),
  });
  post.mockResolvedValue({
    approval_request_id: 'ar-9',
    payload: {
      lines: [
        {
          beneficiary_party_id: DEMO_OPERATOR_ID,
          beneficiary_kind: 'LEGAL',
          // Différent de la saisie (1200) : le bandeau lit la réponse, jamais le formulaire.
          amount: 1150,
          currency: 'XOF',
        },
      ],
    },
  });
  renderWithShell(<PayoutsTab event={EV} />, OPE);
  const open = await screen.findByRole('button', { name: 'Demander un lot' });
  await waitFor(() => expect(open).toBeEnabled());
  await userEvent.click(open);
  const dialog = screen.getByRole('dialog');
  // Seule la redevance (plateforme) se propose : jamais le versement unique du prestataire.
  await userEvent.click(within(dialog).getByRole('combobox', { name: 'Bénéficiaire' }));
  expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(1);
  await userEvent.keyboard('{Escape}');
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Ajouter la ligne du compte légal' }),
  );
  await userEvent.click(within(dialog).getAllByRole('button', { name: 'Retirer la ligne' })[0]!);
  expect(within(dialog).queryByRole('combobox', { name: 'Bénéficiaire' })).not.toBeInTheDocument();
  await userEvent.type(within(dialog).getByRole('textbox', { name: /Montant/ }), '1200');
  await userEvent.type(
    within(dialog).getByRole('textbox', { name: /Numéro mobile/ }),
    '+221770000000',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Envoyer pour approbation' }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      'requestPayoutBatch',
      { ledger_id: LEDGER_ID },
      {
        lines: [
          {
            beneficiary_kind: 'LEGAL',
            amount: 1200,
            currency: 'XOF',
            method: 'WAVE',
            msisdn: '+221770000000',
          },
        ],
      },
      { idempotencyKey: expect.any(String) },
    ),
  );
  expect(await screen.findByText(/en attente d'approbation/)).toBeInTheDocument();
  expect(screen.getByRole('listitem')).toHaveTextContent(/^Compte légal : 1\s150\sFCFA$/);
  // c. le lien du bandeau mène à la demande créée.
  expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
    'href',
    '/fr/approvals/ar-9',
  );
});

test('filtre : les cinq états', async () => {
  serve([]);
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  const select = await screen.findByRole('combobox', { name: 'Statut' });
  expect(
    within(select)
      .getAllByRole('option')
      .map((o) => o.textContent),
  ).toEqual(['Tous', 'Préparé', 'Bloqué', 'Initié', 'Confirmé', 'Échoué']);
  await userEvent.selectOptions(select, 'BLOCKED');
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith('listPayouts', expect.objectContaining({ status: 'BLOCKED' })),
  );
});

test('écran de la plateforme : prestataire, puis un de ses événements', async () => {
  routeGet(get, {
    listOperators: page([{ operator_id: DEMO_OPERATOR_ID, legal_name: 'Presta SA' }]),
    listEvents: page([EV]),
    listPayouts: page([payout({})]),
  });
  renderWithShell(<PlatformPayouts />, PLT);
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Presta SA' }));
  await userEvent.click(await screen.findByRole('combobox', { name: 'Événement' }));
  await userEvent.click(await screen.findByRole('option', { name: EVENT.name }));
  expect(await screen.findByRole('button', { name: 'Valider' })).toBeInTheDocument();
  expect(button('Justificatif')).toBeInTheDocument();
});

test('écran de la plateforme : refusé au prestataire, aucun appel', () => {
  renderWithShell(<PlatformPayouts />, OPE);
  expect(screen.queryByRole('combobox', { name: 'Prestataire' })).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalled();
});

test('saisir un échec : le corps porte le motif seul', async () => {
  serve([payout({ status: 'INITIATED', approved_by: OTHER })]);
  post.mockResolvedValue(payout({ status: 'INITIATED', result_entry_no: 1 }));
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Saisir le résultat' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('combobox', { name: 'Résultat' }));
  await userEvent.click(
    await within(within(dialog).getByRole('listbox')).findByRole('option', { name: 'Échoué' }),
  );
  await userEvent.type(within(dialog).getByLabelText(/Motif d'échec/), 'Numéro invalide');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(post.mock.calls[0]![2]).toEqual({
    outcome: 'FAILED',
    failure_reason: 'Numéro invalide',
  });
});

test('export du lot : un seul fetch, du lot demandé', async () => {
  serve([payout({ status: 'INITIATED', approval_request_id: 'ar-1', approved_by: OTHER })]);
  const blob = new Blob(['a,b\n'], { type: 'text/csv' });
  const fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    blob: async () => blob,
    headers: new Headers({ 'Content-Disposition': 'attachment; filename="lot.csv"' }),
  });
  (globalThis as { fetch: unknown }).fetch = fetchMock;
  Object.assign(URL, { createObjectURL: jest.fn(() => 'blob:x'), revokeObjectURL: jest.fn() });
  renderWithShell(<PayoutsTab event={EV} />, OPE);
  await userEvent.click(await screen.findByRole('button', { name: 'Exporter le lot' }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  const url = String(fetchMock.mock.calls[0]![0]);
  expect(url).toContain('/api/bff/exportPayoutBatch');
  expect(url).toContain('approval_request_id=ar-1');
  expect(await screen.findByText(/lot\.csv/)).toBeInTheDocument();
});

test('saisir un résultat déjà saisi (409) : fenêtre fermée, message, liste relue', async () => {
  serve([payout({ status: 'INITIATED', approved_by: OTHER })]);
  post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Saisir le résultat' }));
  const reads = () => get.mock.calls.filter((c) => c[0] === 'listPayouts').length;
  const before = reads();
  const dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText(/Référence/), 'R-1');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  await waitFor(() => expect(reads()).toBeGreaterThan(before));
});

test('aucun style en ligne dans l’onglet et la fenêtre de résultat (CSP)', async () => {
  serve([payout({ status: 'INITIATED', approved_by: OTHER })]);
  const view = renderWithShell(<PayoutsTab event={EV} />, PLT);
  await userEvent.click(await screen.findByRole('button', { name: 'Saisir le résultat' }));
  expect(view.baseElement.querySelectorAll('[style]')).toHaveLength(0);
});

test('bénéficiaires nommés dans la liste, jamais par leur identifiant', async () => {
  serve(
    [payout({}), payout({ payout_id: 'po-2', beneficiary_party_id: PLATFORM_PARTY, amount: 5000 })],
    { getOperator: { operator_id: DEMO_OPERATOR_ID, legal_name: 'Presta SA' } },
  );
  renderWithShell(<PayoutsTab event={EV} />, PLT);
  const table = await screen.findByRole('table');
  expect(await within(table).findByText('Presta SA')).toBeInTheDocument();
  expect(within(table).getByText('Plateforme')).toBeInTheDocument();
  expect(table.textContent).not.toContain(PLATFORM_PARTY);
  expect(table.textContent).not.toContain(DEMO_OPERATOR_ID);
});

test('aucun style en ligne dans la fenêtre de demande de lot (CSP)', async () => {
  serve([], {
    listPayoutEntitlements: page([
      {
        party_id: PLATFORM_PARTY,
        party_kind: 'PLATFORM',
        currency: 'XOF',
        net_claim: 5000,
        pending_payouts: 0,
        available: 5000,
      },
    ]),
  });
  const view = renderWithShell(<PayoutsTab event={EV} />, OPE);
  const open = await screen.findByRole('button', { name: 'Demander un lot' });
  await waitFor(() => expect(open).toBeEnabled());
  await userEvent.click(open);
  screen.getByRole('dialog');
  expect(view.baseElement.querySelectorAll('[style]')).toHaveLength(0);
});

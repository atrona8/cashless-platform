jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import fs from 'node:fs';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OperatorRoyaltyScreen, PlatformRoyaltyScreen } from '@/features/royalty/royalty-screen';
import { ContestDelayCard } from '@/features/royalty/royalty-delay';
import { renderWithShell } from '../support/render';
import { EVENT, page, routeGet } from '../finance/support';

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;

const OP_ID = '11111111-1111-4111-8111-111111111111';
function line(over: Record<string, unknown> = {}) {
  return {
    line_id: '66666666-6666-4666-8666-666666666666',
    operator_id: OP_ID,
    operator_name: 'Prestataire A',
    event_id: '33333333-3333-4333-8333-333333333333',
    event_name: 'Festival A',
    currency: 'XOF',
    amount_ttc: 118000,
    amount_ht: 100000,
    amount_tax: 18000,
    status: 'TO_VALIDATE',
    contest_expired: false,
    block_reason: null,
    contest_reason: null,
    contested_at: null,
    contest_deadline: null,
    validation_note: null,
    paid_on: null,
    payment_reference: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...over,
  };
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

test('plateforme : onglets, bandeau permanent, échues en tête avec alerte, montant et détail', async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([
      line({ line_id: 'a', event_name: 'Récent' }),
      line({ line_id: 'b', event_name: 'Échu', contest_expired: true }),
    ]),
    listOperators: page([]),
  });
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await screen.findByText('Échu');
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
    'À valider',
    'Contestées',
    'À payer',
    'Payées',
    'Bloquées',
  ]);
  expect(screen.getByRole('note')).toHaveTextContent(
    /hors système : ne la payez pas aussi par un versement/,
  );
  expect(screen.getByRole('note')).not.toHaveTextContent(/mission/);
  expect(screen.getByRole('alert')).toHaveTextContent(/délai de contestation/);
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows[0]).toHaveTextContent('Échu');
  expect(rows[1]).toHaveTextContent('Récent');
  expect(rows[0]).toHaveTextContent(/118\s000\sFCFA/);
  expect(rows[0]).toHaveTextContent(/HT 100\s000\sFCFA · taxe 18\s000\sFCFA/);
  expect(mockGet.mock.calls.find((c) => c[0] === 'listRoyaltyLines')![1]).toMatchObject({
    status: 'TO_VALIDATE',
  });
  await userEvent.click(screen.getByRole('tab', { name: 'Bloquées' }));
  await screen.findByRole('tab', { name: 'Bloquées', selected: true });
  expect(mockGet.mock.calls.some((c) => c[1]?.status === 'BLOCKED')).toBe(true);
  expect(screen.getByRole('note')).toBeInTheDocument();
});

test('valider : montant et devise en toutes lettres, envoi sans note', async () => {
  routeGet(mockGet, { listRoyaltyLines: page([line()]), listOperators: page([]) });
  mockPost.mockResolvedValue(line({ status: 'TO_PAY' }));
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Valider' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent(/118\s000\sFCFA/);
  expect(dialog).toHaveTextContent(/franc CFA/i);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(mockPost).toHaveBeenCalledWith(
    'validateRoyaltyLine',
    { line_id: line().line_id },
    {},
    { idempotencyKey: expect.any(String) },
  );
});

test('valider une ligne contestée : note obligatoire, aucun appel sans elle', async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([line({ status: 'CONTESTED', contest_reason: 'Montant faux' })]),
    listOperators: page([]),
  });
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  expect(await screen.findByText(/Contestation : Montant faux/)).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Valider' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(mockPost).not.toHaveBeenCalled();
});

test('bloquer : motif envoyé ; 422 affiché sous le champ ; 409 en bandeau', async () => {
  routeGet(mockGet, { listRoyaltyLines: page([line()]), listOperators: page([]) });
  mockPost.mockRejectedValueOnce(
    new ApiFailure({
      status: 422,
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ pointer: '/reason', message: 'Motif trop court' }],
    }),
  );
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Bloquer' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByRole('textbox'), 'trop court');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Bloquer' }));
  expect(await within(dialog).findByText('Motif trop court')).toBeInTheDocument();
  expect(mockPost).toHaveBeenCalledWith(
    'blockRoyaltyLine',
    { line_id: line().line_id },
    { reason: 'trop court' },
    expect.anything(),
  );
  mockPost.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Bloquer' }));
  expect(await within(dialog).findByText(/./, { selector: '[class*="bg-redbg"]' })).toBeTruthy();
});

test('401 REAUTH_REQUIRED : invite de réauthentification', async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([line({ status: 'BLOCKED', block_reason: 'Doute' })]),
    listOperators: page([]),
  });
  jest.spyOn(window, 'open').mockReturnValue(null);
  mockPost.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await userEvent.click(await screen.findByRole('tab', { name: 'Bloquées' }));
  expect(await screen.findByText(/Motif du blocage : Doute/)).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Débloquer' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Débloquer' }),
  );
  expect(await screen.findByRole('button', { name: /authentifier/i })).toBeInTheDocument();
});

test('délai par prestataire : lecture, « provisoire », écriture', async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([]),
    listOperators: page([{ operator_id: OP_ID, legal_name: 'Prestataire A' }]),
    getRoyaltyContestDelay: {
      operator_id: OP_ID,
      days: 15,
      provisional: true,
      confirm_by: '2027-01-31',
    },
  });
  mockPost.mockResolvedValue({
    operator_id: OP_ID,
    days: 30,
    provisional: false,
    confirm_by: null,
  });
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Prestataire A' }));
  expect(await screen.findByText(/Délai actuel : 15 jours/)).toBeInTheDocument();
  expect(screen.getByText('provisoire')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/Délai \(jours/), '30');
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer le délai' }));
  expect(mockPost).toHaveBeenCalledWith(
    'setRoyaltyContestDelay',
    { operator_id: OP_ID },
    { days: 30 },
    { idempotencyKey: expect.any(String) },
  );
  expect(await screen.findByText('Délai enregistré.')).toBeInTheDocument();
});

test('délai provisoire sans date (« porteur du projet », valeur réelle de l’API) : aucune erreur, qui confirme affiché', async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([]),
    listOperators: page([{ operator_id: OP_ID, legal_name: 'Prestataire A' }]),
    getRoyaltyContestDelay: {
      operator_id: OP_ID,
      days: 15,
      provisional: true,
      confirm_by: 'porteur du projet',
    },
  });
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Prestataire A' }));
  expect(await screen.findByText(/Délai actuel : 15 jours/)).toBeInTheDocument();
  expect(screen.getByText(/À confirmer par : porteur du projet/)).toBeInTheDocument();
});

test('délai hors 1-90 : aucun appel', async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([]),
    listOperators: page([{ operator_id: OP_ID, legal_name: 'Prestataire A' }]),
    getRoyaltyContestDelay: { operator_id: OP_ID, days: 15, provisional: false, confirm_by: null },
  });
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Prestataire A' }));
  await userEvent.type(await screen.findByLabelText(/Délai \(jours/), '95');
  expect(screen.getByRole('button', { name: 'Enregistrer le délai' })).toBeDisabled();
  expect(mockPost).not.toHaveBeenCalled();
});

const PAYOUT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/** Ajoute aux réponses en place l'événement et un versement confirmé à la plateforme, du montant de la ligne. */
function withPayout() {
  const served = mockGet.getMockImplementation()!;
  const l = line();
  mockGet.mockImplementation(async (op: string, params?: Record<string, unknown>) => {
    if (op === 'getEvent') return EVENT;
    if (op === 'listPayouts')
      return page([
        {
          payout_id: PAYOUT_ID,
          beneficiary_party_id: '44444444-4444-4444-8444-444444444444',
          amount: l.amount_ttc,
          currency: l.currency,
          status: 'CONFIRMED',
          external_reference: 'VIR-PLT',
          initiated_at: '2026-12-05T10:00:00Z',
        },
      ]);
    return served(op, params);
  });
}
const pickPayout = async (dialog: HTMLElement) =>
  userEvent.selectOptions(
    await within(dialog).findByRole('combobox', { name: 'Versement à la plateforme' }),
    PAYOUT_ID,
  );

test("prestataire : « J'ai payé » sur À payer, motif de blocage et note visibles", async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([
      line({ line_id: 'p', status: 'TO_PAY', validation_note: 'Vérifié' }),
      line({ line_id: 'q', status: 'BLOCKED', block_reason: 'Litige en cours' }),
      line({ line_id: 'r', status: 'PAID', paid_on: '2026-12-05', payment_reference: 'VIR-9' }),
    ]),
  });
  mockPost.mockResolvedValue(line({ status: 'PAID' }));
  withPayout();
  renderWithShell(<OperatorRoyaltyScreen />, { roles: ['OPERATOR_ADMIN'] });
  expect(await screen.findByText(/Note de validation : Vérifié/)).toBeInTheDocument();
  expect(screen.getByText(/Motif du blocage : Litige en cours/)).toBeInTheDocument();
  expect(screen.getByText(/Payée le .*référence VIR-9/)).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: "J'ai payé" })).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: 'Contester' })).toHaveLength(1);
  expect(screen.getByRole('note')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: "J'ai payé" }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('button', { name: 'Confirmer' })).toBeDisabled();
  await userEvent.type(within(dialog).getByLabelText('Date du paiement'), '2026-12-07');
  await userEvent.type(within(dialog).getByLabelText('Référence du paiement'), 'VIR-1');
  await pickPayout(dialog);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }));
  expect(mockPost).toHaveBeenCalledWith(
    'confirmRoyaltyPayment',
    { line_id: 'p' },
    { paid_on: '2026-12-07', reference: 'VIR-1', payout_id: PAYOUT_ID },
    { idempotencyKey: expect.any(String) },
  );
});

test('prestataire : 409 au paiement, contestation avec motif', async () => {
  routeGet(mockGet, { listRoyaltyLines: page([line({ status: 'TO_PAY' })]) });
  mockPost.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
  withPayout();
  renderWithShell(<OperatorRoyaltyScreen />, { roles: ['OPERATOR_ADMIN'] });
  await userEvent.click(await screen.findByRole('button', { name: "J'ai payé" }));
  let dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Date du paiement'), '2026-12-07');
  await userEvent.type(within(dialog).getByLabelText('Référence du paiement'), 'X');
  await pickPayout(dialog);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }));
  expect(await within(dialog).findByText(/n'est plus à payer/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
  mockPost.mockResolvedValueOnce(line({ status: 'CONTESTED' }));
  await userEvent.click(screen.getByRole('button', { name: 'Contester' }));
  dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByRole('textbox'), 'Montant incorrect');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Contester' }));
  expect(mockPost).toHaveBeenLastCalledWith(
    'contestRoyaltyLine',
    { line_id: line().line_id },
    { reason: 'Montant incorrect' },
    expect.anything(),
  );
});

test('sans droit : aucun appel', async () => {
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['OPERATOR_ADMIN'] });
  renderWithShell(<OperatorRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  expect(mockGet).not.toHaveBeenCalled();
});

test('anglais : textes traduits', async () => {
  routeGet(mockGet, { listRoyaltyLines: page([]), listOperators: page([]) });
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'], locale: 'en' });
  expect(await screen.findByRole('tab', { name: 'To validate' })).toBeInTheDocument();
});

test("aucun attribut style dans les sources de l'écran", () => {
  const dir = path.resolve(__dirname, '../../../src/features/royalty');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.tsx'))) {
    expect(fs.readFileSync(path.join(dir, f), 'utf8')).not.toMatch(/\sstyle=/);
  }
});

test('prestataire : pas de « Contester » sur une ligne contestée (409 au contrat)', async () => {
  routeGet(mockGet, {
    listRoyaltyLines: page([line({ status: 'CONTESTED', contest_reason: 'Montant faux' })]),
  });
  renderWithShell(<OperatorRoyaltyScreen />, { roles: ['OPERATOR_ADMIN'] });
  await screen.findByText(/Contestation : Montant faux/);
  expect(screen.queryByRole('button', { name: 'Contester' })).not.toBeInTheDocument();
});

test('délai : lecture seule sans le droit setRoyaltyContestDelay', async () => {
  routeGet(mockGet, {
    listOperators: page([{ operator_id: OP_ID, legal_name: 'Prestataire A' }]),
    getRoyaltyContestDelay: { operator_id: OP_ID, days: 15, provisional: false, confirm_by: null },
  });
  renderWithShell(<ContestDelayCard />, { roles: ['OPERATOR_ADMIN'] });
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Prestataire A' }));
  expect(await screen.findByText(/Délai actuel : 15 jours/)).toBeInTheDocument();
  expect(screen.queryByLabelText(/Délai \(jours/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Enregistrer le délai' })).not.toBeInTheDocument();
});

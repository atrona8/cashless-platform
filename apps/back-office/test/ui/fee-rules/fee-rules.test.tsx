jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { FeeRulesScreen } from '@/features/fee-rules/fee-rules-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ADMIN = { roles: ['OPERATOR_ADMIN'] } as const;
const ORG = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const CONTRACT = 'cccccccc-2222-4222-8222-cccccccccccc';
const RULE_ID = 'ffffffff-3333-4333-8333-ffffffffffff';
const rule = (over: Record<string, unknown> = {}) => ({
  fee_rule_id: RULE_ID,
  operator_id: OP,
  scope_type: 'OPERATOR_CONTRACT',
  scope_id: CONTRACT,
  payer_purpose: 'ORG_FPREST',
  beneficiary_purpose: 'OPE_FRAIS',
  basis: 'TOPUP_AMOUNT',
  rate_bps: 150,
  fixed_amount: 0,
  min_amount: null,
  max_amount: null,
  tax_code: null,
  tax_inclusive: true,
  trigger: 'REALTIME',
  valid_from: '2026-12-01T08:00:00Z',
  valid_to: null,
  version: 1,
  ...over,
});
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) => {
    if (op === 'listFeeRules')
      return page([rule(), rule({ fee_rule_id: 'x', valid_to: '2026-12-02T08:00:00Z' })]);
    if (op === 'listOrganizers') return page([{ organizer_id: ORG, legal_name: 'Orga Dakar' }]);
    if (op === 'listOrganizerContracts') return page([{ contract_id: CONTRACT, version: 2 }]);
    return page([]);
  });
});

describe('règles de frais (OPE-17)', () => {
  it('liste les règles et ne propose le remplacement que pour une règle en vigueur', async () => {
    const { container } = renderWithShell(<FeeRulesScreen />, ADMIN);
    await waitFor(() =>
      expect(screen.getAllByText('Organisateur : frais du prestataire')).toHaveLength(2),
    );
    expect(screen.getAllByRole('button', { name: /^Remplacer la règle/ })).toHaveLength(1);
    expect(screen.getAllByText('1.5 %')).toHaveLength(2);
    expect(get).toHaveBeenCalledWith('listFeeRules', expect.objectContaining({ operator_id: OP }));
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('crée une règle avec des listes de choix et envoie le corps attendu', async () => {
    post.mockResolvedValue(rule());
    const user = userEvent.setup();
    renderWithShell(<FeeRulesScreen />, ADMIN);
    await screen.findAllByText('Organisateur : frais du prestataire');
    await user.click(screen.getByRole('button', { name: 'Nouvelle règle' }));
    const panel = screen.getByRole('dialog');
    const pick = async (label: RegExp, option: RegExp) => {
      await user.click(within(panel).getByRole('combobox', { name: label }));
      await user.click(await screen.findByRole('option', { name: option }));
    };
    await pick(/^Organisateur/, /Orga Dakar/);
    await pick(/^Contrat/, /Contrat v2/);
    await pick(/^Payeur/, /^Organisateur : frais du prestataire$/);
    await pick(/^Bénéficiaire/, /^Prestataire : frais facturés$/);
    await pick(/^Assiette/, /Montant des recharges/);
    await user.clear(within(panel).getByLabelText(/^Taux/));
    await user.type(within(panel).getByLabelText(/^Taux/), '150');
    await user.click(within(panel).getByRole('button', { name: 'Créer la règle' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'createFeeRule',
      { operator_id: OP },
      expect.objectContaining({
        scope_type: 'OPERATOR_CONTRACT',
        scope_id: CONTRACT,
        payer_purpose: 'ORG_FPREST',
        beneficiary_purpose: 'OPE_FRAIS',
        basis: 'TOPUP_AMOUNT',
        trigger: 'REALTIME',
        rate_bps: 150,
      }),
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Règle créée.')).toBeInTheDocument();
  });

  it('refuse une saisie invalide sans appeler l’API', async () => {
    const user = userEvent.setup();
    renderWithShell(<FeeRulesScreen />, ADMIN);
    await screen.findAllByText('Organisateur : frais du prestataire');
    await user.click(screen.getByRole('button', { name: 'Nouvelle règle' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Créer la règle' }),
    );
    expect((await screen.findAllByText('Ce champ est obligatoire.')).length).toBeGreaterThan(0);
    expect(post).not.toHaveBeenCalled();
  });

  it('remplace une règle : champs immuables verrouillés, jamais de modification en place', async () => {
    post.mockResolvedValue(rule({ version: 2 }));
    const user = userEvent.setup();
    renderWithShell(<FeeRulesScreen />, ADMIN);
    await screen.findAllByText('Organisateur : frais du prestataire');
    await user.click(screen.getByRole('button', { name: /^Remplacer la règle/ }));
    const panel = screen.getByRole('dialog');
    for (const name of [/^Portée/, /^Payeur/, /^Bénéficiaire/, /^Assiette/])
      expect(within(panel).getByRole('combobox', { name })).toBeDisabled();
    expect(within(panel).getByLabelText(/^Taux/)).toHaveValue(150);
    await user.clear(within(panel).getByLabelText(/^Taux/));
    await user.type(within(panel).getByLabelText(/^Taux/), '200');
    await user.click(within(panel).getByRole('button', { name: 'Remplacer la règle' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('replaceFeeRule');
    expect(post.mock.calls[0][1]).toEqual({ operator_id: OP, fee_rule_id: RULE_ID });
    expect(post.mock.calls[0][2]).toEqual(
      expect.objectContaining({ rate_bps: 200, basis: 'TOPUP_AMOUNT' }),
    );
    expect(await screen.findByText('Règle remplacée.')).toBeInTheDocument();
  });

  it('pendant un événement en cours (202), affiche la demande en attente et rien de fait', async () => {
    post.mockResolvedValue({ approval_request_id: 'req-1' });
    const user = userEvent.setup();
    renderWithShell(<FeeRulesScreen />, ADMIN);
    await screen.findAllByText('Organisateur : frais du prestataire');
    await user.click(screen.getByRole('button', { name: /^Remplacer la règle/ }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Remplacer la règle' }),
    );
    expect(await screen.findByText(/en attente d'une autre personne/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Demandes à approuver' })).toBeInTheDocument();
    expect(screen.queryByText('Règle remplacée.')).toBeNull();
  });

  it('affiche le refus 422 de l’API', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    const user = userEvent.setup();
    renderWithShell(<FeeRulesScreen />, ADMIN);
    await screen.findAllByText('Organisateur : frais du prestataire');
    await user.click(screen.getByRole('button', { name: /^Remplacer la règle/ }));
    const panel = screen.getByRole('dialog');
    await user.click(within(panel).getByRole('button', { name: 'Remplacer la règle' }));
    expect(await within(panel).findByRole('alert')).toBeInTheDocument();
  });
});

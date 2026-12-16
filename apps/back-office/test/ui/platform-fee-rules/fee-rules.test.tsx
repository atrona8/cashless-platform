jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PlatformFeeRulesScreen } from '@/features/platform-fee-rules/fee-rules-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OP = '11111111-1111-4111-8111-111111111111';
const CONTRACT = 'cccccccc-2222-4222-8222-cccccccccccc';
const OLD_CONTRACT = 'dddddddd-4444-4444-8444-dddddddddddd';
const RULE_ID = 'ffffffff-3333-4333-8333-ffffffffffff';
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;
const rule = (over: Record<string, unknown> = {}) => ({
  fee_rule_id: RULE_ID,
  operator_id: OP,
  scope_type: 'PLATFORM_CONTRACT',
  scope_id: CONTRACT,
  payer_purpose: 'OPE_REDEV',
  beneficiary_purpose: 'PLT_REDEV',
  basis: 'FEE_AMOUNT',
  rate_bps: 1000,
  fixed_amount: 5000,
  min_amount: null,
  max_amount: null,
  tax_code: null,
  tax_inclusive: true,
  trigger: 'CLOSING',
  valid_from: '2026-12-01T08:00:00Z',
  valid_to: null,
  version: 1,
  ...over,
});
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });

let rules: unknown[];
let contracts: unknown[];
beforeEach(() => {
  jest.clearAllMocks();
  rules = [rule(), rule({ fee_rule_id: 'closed-1', valid_to: '2026-12-02T08:00:00Z' })];
  contracts = [
    { contract_id: 'old', version: 1, valid_from: '2026-01-01T00:00:00Z' },
    { contract_id: CONTRACT, version: 2, valid_from: '2026-06-01T00:00:00Z' },
  ];
  get.mockImplementation(async (op: string) => {
    if (op === 'listOperators') return page([{ operator_id: OP, legal_name: 'Prestataire A' }]);
    if (op === 'listPlatformFeeRules') return page(rules);
    if (op === 'listPlatformContracts') return page(contracts);
    return page([]);
  });
});

async function pickOperator(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('combobox', { name: /^Prestataire/ }));
  await user.click(await screen.findByRole('option', { name: 'Prestataire A' }));
}

async function openCreate(user: ReturnType<typeof userEvent.setup>) {
  const button = await screen.findByRole('button', { name: 'Nouvelle redevance' });
  await waitFor(() => expect(button).toBeEnabled());
  await user.click(button);
}

describe('redevances de plateforme (PLT-12)', () => {
  it('sans prestataire choisi : invite à en choisir un, aucune lecture de règle', async () => {
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    expect(await screen.findByText(/Choisissez un prestataire/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('listPlatformFeeRules', expect.anything());
    expect(screen.queryByRole('button', { name: 'Nouvelle redevance' })).toBeNull();
  });

  it('liste les règles du prestataire ; le remplacement est proposé pour la règle en vigueur seule', async () => {
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    await screen.findAllByText(/^10 %/);
    expect(get).toHaveBeenCalledWith(
      'listPlatformFeeRules',
      expect.objectContaining({ operator_id: OP }),
    );
    expect(screen.getAllByRole('button', { name: /^Remplacer la redevance/ })).toHaveLength(1);
    expect(screen.getByText('Fermée')).toBeInTheDocument();
  });

  it('crée une règle de portée PLATFORM_CONTRACT sur le contrat le plus récent', async () => {
    post.mockResolvedValue(rule());
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    await screen.findAllByText(/^10 %/);
    await openCreate(user);
    const panel = screen.getByRole('dialog');
    expect(within(panel).getByText('Les montants sont en FCFA.')).toBeInTheDocument();
    await user.clear(within(panel).getByLabelText(/^Taux/));
    await user.type(within(panel).getByLabelText(/^Taux/), '800');
    await user.click(within(panel).getByRole('button', { name: 'Créer la règle' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'createPlatformFeeRule',
      { operator_id: OP },
      expect.objectContaining({
        scope_type: 'PLATFORM_CONTRACT',
        scope_id: CONTRACT,
        payer_purpose: 'OPE_REDEV',
        beneficiary_purpose: 'PLT_REDEV',
        basis: 'FEE_AMOUNT',
        rate_bps: 800,
      }),
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Redevance créée.')).toBeInTheDocument();
  });

  it('409 : propose le remplacement de la règle en vigueur, qui part par replaceFeeRule', async () => {
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }))
      .mockResolvedValueOnce(rule({ version: 2, rate_bps: 700 }));
    // La règle en vigueur garde son contrat d'origine, même si un contrat plus récent existe.
    rules = [rule({ scope_id: OLD_CONTRACT })];
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    await screen.findAllByText(/^10 %/);
    await openCreate(user);
    let panel = screen.getByRole('dialog');
    await user.clear(within(panel).getByLabelText(/^Taux/));
    await user.type(within(panel).getByLabelText(/^Taux/), '700');
    await user.click(within(panel).getByRole('button', { name: 'Créer la règle' }));
    expect(await within(panel).findByText(/Une règle en vigueur existe déjà/)).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Remplacer la règle en vigueur' }));
    panel = screen.getByRole('dialog');
    // Remplacement : la saisie est gardée, contrat, payeur, bénéficiaire et assiette sont verrouillés.
    expect(within(panel).getByLabelText(/^Taux/)).toHaveValue(700);
    for (const name of [/^Payeur/, /^Bénéficiaire/, /^Assiette/])
      expect(within(panel).getByRole('combobox', { name })).toBeDisabled();
    await user.click(within(panel).getByRole('button', { name: 'Remplacer la règle' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][0]).toBe('replaceFeeRule');
    expect(post.mock.calls[1][1]).toEqual({ operator_id: OP, fee_rule_id: RULE_ID });
    expect(post.mock.calls[1][2]).toEqual(
      expect.objectContaining({
        scope_type: 'PLATFORM_CONTRACT',
        scope_id: OLD_CONTRACT,
        rate_bps: 700,
      }),
    );
    expect(await screen.findByText('Redevance remplacée.')).toBeInTheDocument();
  });

  it('409 sans règle en vigueur connue : message, aucun bouton de remplacement', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    rules = [];
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    await openCreate(user);
    const panel = screen.getByRole('dialog');
    await user.click(within(panel).getByRole('button', { name: 'Créer la règle' }));
    expect(await within(panel).findByText(/Rechargez la liste/)).toBeInTheDocument();
    expect(
      within(panel).queryByRole('button', { name: 'Remplacer la règle en vigueur' }),
    ).toBeNull();
  });

  it('affiche le refus 422 de l’API', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    await openCreate(user);
    const panel = screen.getByRole('dialog');
    await user.click(within(panel).getByRole('button', { name: 'Créer la règle' }));
    expect(await within(panel).findByRole('alert')).toBeInTheDocument();
    expect(within(panel).queryByText(/Une règle en vigueur existe déjà/)).toBeNull();
  });

  it('refuse une saisie invalide sans appeler l’API', async () => {
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    await openCreate(user);
    const panel = screen.getByRole('dialog');
    await user.clear(within(panel).getByLabelText(/^Taux/));
    await user.type(within(panel).getByLabelText(/^Taux/), '20000');
    await user.click(within(panel).getByRole('button', { name: 'Créer la règle' }));
    expect(await within(panel).findByText('Entier entre 0 et 10 000.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('ignore une version de contrat à date d’effet future : la version en vigueur reçoit la règle', async () => {
    post.mockResolvedValue(rule());
    contracts = [
      ...contracts,
      { contract_id: 'future', version: 3, valid_from: '2999-01-01T00:00:00Z' },
    ];
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    await openCreate(user);
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Créer la règle' }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][2]).toEqual(expect.objectContaining({ scope_id: CONTRACT }));
  });

  it('sans version de contrat effective : bandeau et création impossible', async () => {
    contracts = [{ contract_id: 'future', version: 1, valid_from: '2999-01-01T00:00:00Z' }];
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    expect(
      await screen.findByText(/n'a pas encore de contrat avec la plateforme/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nouvelle redevance' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('états : vide, chargement, erreur, prestataire sans contrat', async () => {
    rules = [];
    contracts = [];
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    expect(
      await screen.findByText('Aucune redevance de plateforme pour ce prestataire.'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/n'a pas encore de contrat avec la plateforme/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nouvelle redevance' })).toBeDisabled();
  });

  it('état de chargement puis erreur de lecture avec reprise', async () => {
    let fail = true;
    get.mockImplementation(async (op: string) => {
      if (op === 'listOperators') return page([{ operator_id: OP, legal_name: 'Prestataire A' }]);
      if (op === 'listPlatformFeeRules') {
        if (fail) throw new ApiFailure({ status: 500, code: 'INTERNAL' });
        return page([rule()]);
      }
      return page([{ contract_id: CONTRACT, version: 1, valid_from: '2026-01-01T00:00:00Z' }]);
    });
    const user = userEvent.setup();
    renderWithShell(<PlatformFeeRulesScreen />, PLATFORM);
    await pickOperator(user);
    expect(screen.queryByText('Aucune redevance de plateforme pour ce prestataire.')).toBeNull();
    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    fail = false;
    await user.click(retry);
    expect((await screen.findAllByText(/^10 %/)).length).toBeGreaterThan(0);
  });

  it('lecture seule pour un OPERATOR_ADMIN : sa liste, ni création ni remplacement', async () => {
    renderWithShell(<PlatformFeeRulesScreen />, { roles: ['OPERATOR_ADMIN'], operatorId: OP });
    await screen.findAllByText(/^10 %/);
    expect(screen.queryByRole('combobox', { name: /^Prestataire/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nouvelle redevance' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remplacer/ })).toBeNull();
    expect(get).not.toHaveBeenCalledWith('listPlatformContracts', expect.anything());
  });

  it('aucun bouton d’écriture pour les autres rôles : écran refusé', async () => {
    renderWithShell(<PlatformFeeRulesScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(screen.queryByRole('button', { name: 'Nouvelle redevance' })).toBeNull();
    expect(get).not.toHaveBeenCalledWith('listPlatformFeeRules', expect.anything());
  });
});

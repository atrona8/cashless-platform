// WP20 : remplacer une règle exige le rôle de sa portée (« même rôle que pour la créer ») ; la portée EVENT est nommée.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { FeeRulesScreen } from '@/features/fee-rules/fee-rules-screen';
import { canReplaceScope } from '@/features/fee-rules/purposes';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EVENT = 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee';
const CONTRACT = 'cccccccc-2222-4222-8222-cccccccccccc';
const rule = (id: string, scope_type: string, scope_id: string) => ({
  fee_rule_id: id,
  operator_id: OP,
  scope_type,
  scope_id,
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
});
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) => {
    if (op === 'listFeeRules')
      return page([rule('r1', 'OPERATOR_CONTRACT', CONTRACT), rule('r2', 'EVENT', EVENT)]);
    if (op === 'getEvent') return { event_id: EVENT, operator_id: OP, name: 'Festival Sahel' };
    return page([]);
  });
});

describe('règles de frais : remplacement selon le rôle', () => {
  it('OPERATOR_ADMIN : remplace la règle du contrat, pas celle d’un événement', async () => {
    renderWithShell(<FeeRulesScreen />, { roles: ['OPERATOR_ADMIN'] });
    await waitFor(() =>
      expect(screen.getAllByText('Organisateur : frais du prestataire')).toHaveLength(2),
    );
    expect(screen.getAllByRole('button', { name: /^Remplacer la règle/ })).toHaveLength(1);
  });

  it('ORGANIZER_ADMIN : remplace la règle d’un événement, pas celle du contrat', async () => {
    renderWithShell(<FeeRulesScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await waitFor(() =>
      expect(screen.getAllByText('Organisateur : frais du prestataire')).toHaveLength(2),
    );
    expect(screen.getAllByRole('button', { name: /^Remplacer la règle/ })).toHaveLength(1);
  });

  it('la portée d’un événement est nommée, plus seulement identifiée par 8 caractères', async () => {
    renderWithShell(<FeeRulesScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/Festival Sahel/)).toBeInTheDocument();
  });

  it('canReplaceScope : rôle de la portée, PLATFORM_ADMIN pour la redevance de plateforme', () => {
    expect(canReplaceScope(new Set(['OPERATOR_ADMIN']), 'PSP_CONFIGURATION')).toBe(true);
    expect(canReplaceScope(new Set(['OPERATOR_ADMIN']), 'EVENT')).toBe(false);
    expect(canReplaceScope(new Set(['ORGANIZER_ADMIN']), 'PARTICIPATION')).toBe(true);
    expect(canReplaceScope(new Set(['PLATFORM_ADMIN']), 'PLATFORM_CONTRACT')).toBe(true);
    expect(canReplaceScope(new Set(['PLATFORM_ADMIN']), 'EVENT')).toBe(false);
  });
});

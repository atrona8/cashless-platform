jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { PlatformRoyaltyScreen } from '@/features/royalty/royalty-screen';
import { renderWithShell } from '../support/render';
import { page, routeGet } from '../finance/support';

const mockGet = bffGet as jest.Mock;
const LINE_ID = '66666666-6666-4666-8666-666666666666';
const line = (over: Record<string, unknown> = {}) => ({
  line_id: LINE_ID,
  operator_id: '11111111-1111-4111-8111-111111111111',
  operator_name: 'Prestataire A',
  event_id: '33333333-3333-4333-8333-333333333333',
  event_name: 'Festival A',
  currency: 'XOF',
  amount_ttc: 118000,
  amount_ht: 100000,
  amount_tax: 18000,
  status: 'PAID',
  contest_expired: false,
  block_reason: null,
  contest_reason: null,
  contested_at: null,
  contest_deadline: null,
  validation_note: 'Validée',
  paid_on: '2026-12-10',
  payment_reference: 'VIR-42',
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-11T10:00:00Z',
  ...over,
});

beforeEach(() => mockGet.mockReset());

async function openDetail() {
  const user = userEvent.setup();
  renderWithShell(<PlatformRoyaltyScreen />, { roles: ['PLATFORM_ADMIN'] });
  await screen.findByText('Festival A');
  await user.click(screen.getByRole('button', { name: /^Ouvrir le détail de la ligne/ }));
  return { user, panel: await screen.findByRole('dialog') };
}

describe('ligne de redevance (PLT-07)', () => {
  it('ouvre le détail par getRoyaltyLine, sans lien « Justificatif » pour la plateforme', async () => {
    routeGet(mockGet, {
      listRoyaltyLines: page([line()]),
      listOperators: page([]),
      getRoyaltyLine: line(),
    });
    const { panel } = await openDetail();
    expect(await within(panel).findByText('VIR-42', { exact: false })).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('getRoyaltyLine', { line_id: LINE_ID });
    expect(within(panel).getByText('Montant HT')).toBeInTheDocument();
    expect(within(panel).getByText('Validée')).toBeInTheDocument();
    // OP-N237 : `getOperatorPayoutJustification` rend 403 au PLATFORM_ADMIN ; aucun lien, aucun appel.
    expect(screen.queryByText(/justificatif/i)).toBeNull();
    expect(screen.queryByRole('link', { name: /justificatif/i })).toBeNull();
    expect(mockGet.mock.calls.map((c) => c[0])).not.toContain('getOperatorPayoutJustification');
  });

  it('état de chargement puis erreur du détail, la liste reste lisible', async () => {
    routeGet(mockGet, {
      listRoyaltyLines: page([line()]),
      listOperators: page([]),
      getRoyaltyLine: new ApiFailure({ status: 500, code: 'INTERNAL' }),
    });
    const { panel } = await openDetail();
    expect(await within(panel).findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.getAllByText('Festival A').length).toBeGreaterThan(0);
  });

  it('ligne introuvable : message neutre de page absente', async () => {
    routeGet(mockGet, {
      listRoyaltyLines: page([line()]),
      listOperators: page([]),
      getRoyaltyLine: new ApiFailure({ status: 404, code: 'NOT_FOUND' }),
    });
    const { panel } = await openDetail();
    await within(panel).findByText(/introuvable|n'existe pas/i);
  });
});

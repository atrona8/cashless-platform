jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

jest.mock('@/lib/staff/staff-context', () => {
  const actual = jest.requireActual('@/lib/staff/staff-context');
  return {
    ...actual,
    useStaff: () => {
      const s = actual.useStaff();
      return { ...s, can: (op: string) => !mockDenied.includes(op) && s.can(op) };
    },
  };
});
const mockDenied: string[] = [];

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { CashDepositsScreen } from '@/features/cash-deposits/cash-deposits-screen';
import { parseAmountMinor } from '@/features/cash-deposits/amount';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = '33333333-3333-4333-8333-333333333333';
const LEDGER = '77777777-7777-4777-8777-777777777777';
const APPROVAL = '99999999-9999-4999-8999-999999999999';

const deposit = (over: Record<string, unknown> = {}) => ({
  approval_request_id: APPROVAL,
  status: 'EXECUTED',
  amount: 450000,
  currency: 'XOF',
  bank_reference: 'BORD-2026-12-0042',
  requested_by: '66666666-6666-4666-8666-666666666666',
  requested_at: '2026-12-01T10:00:00Z',
  decided_by: null,
  decided_at: null,
  transaction_id: null,
  ...over,
});
const ORGANIZER = { roles: ['ORGANIZER_ADMIN'] as const };

async function chooseEvent(): Promise<void> {
  const box = screen.getByRole('combobox', { name: 'Événement' });
  await userEvent.click(box);
  await userEvent.type(box, 'Festival');
  await userEvent.click(await screen.findByRole('option', { name: /Festival Dakar/ }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockDenied.length = 0;
  navigationSpies.search = '';
  get.mockImplementation(async (op: string) => {
    if (op === 'listCashDeposits') return { data: [deposit()], has_more: false, next_cursor: null };
    if (op === 'listEvents')
      return {
        data: [{ event_id: EVENT, name: 'Festival Dakar', ledger_id: LEDGER, currency: 'XOF' }],
        has_more: false,
        next_cursor: null,
      };
    return { data: [], has_more: false };
  });
});

describe('montant', () => {
  it('convertit en unités mineures entières selon la devise', () => {
    expect(parseAmountMinor('4500', 'XOF')).toBe(4500);
    expect(parseAmountMinor('45,50', 'EUR')).toBe(4550);
    expect(parseAmountMinor('45.5', 'EUR')).toBe(4550);
    expect(parseAmountMinor('45,5', 'XOF')).toBeNull();
    expect(parseAmountMinor('0', 'XOF')).toBeNull();
    expect(parseAmountMinor('-3', 'XOF')).toBeNull();
    expect(parseAmountMinor('abc', 'XOF')).toBeNull();
  });
});

describe('liste', () => {
  it("lit le grand livre de l'événement choisi, statut traduit, montant formaté", async () => {
    renderWithShell(<CashDepositsScreen />, ORGANIZER);
    expect(await screen.findByText(/Choisissez un événement/)).toBeInTheDocument();
    expect(get.mock.calls.some((c) => c[0] === 'listCashDeposits')).toBe(false);
    await chooseEvent();
    expect(await screen.findByText('BORD-2026-12-0042')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Exécuté' })).toBeInTheDocument();
    expect(screen.getByText(/^450.000.FCFA$/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listCashDeposits',
      expect.objectContaining({ ledger_id: LEDGER }),
    );
  });

  it("ne rend jamais la note de décision ni le motif d'échec", async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listCashDeposits')
        return {
          data: [
            deposit({
              status: 'FAILED',
              decision_note: 'NOTE-SECRETE',
              failure_reason: 'RAISON-X',
            }),
          ],
          has_more: false,
        };
      return {
        data: [{ event_id: EVENT, name: 'Festival Dakar', ledger_id: LEDGER, currency: 'XOF' }],
        has_more: false,
      };
    });
    renderWithShell(<CashDepositsScreen />, ORGANIZER);
    await chooseEvent();
    await screen.findByRole('cell', { name: 'Échoué' });
    expect(document.body.textContent).not.toContain('NOTE-SECRETE');
    expect(document.body.textContent).not.toContain('RAISON-X');
  });
});

describe('demande', () => {
  it('valide la saisie sans appel, puis envoie un entier et affiche le 202', async () => {
    renderWithShell(<CashDepositsScreen />, ORGANIZER);
    await chooseEvent();
    await screen.findByText('BORD-2026-12-0042');
    await userEvent.click(screen.getByRole('button', { name: 'Demander un dépôt' }));
    await userEvent.type(screen.getByLabelText(/Montant \(XOF\)/), '12,5');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande' }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    await userEvent.clear(screen.getByLabelText(/Montant \(XOF\)/));
    await userEvent.type(screen.getByLabelText(/Montant \(XOF\)/), '450000');
    await userEvent.type(screen.getByLabelText(/Référence du bordereau/), 'BORD-1');
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        'requestCashDeposit',
        { ledger_id: LEDGER },
        { amount: 450000, bank_reference: 'BORD-1' },
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      ),
    );
    expect(await screen.findByText('Demande créée')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
  });

  it("affiche le refus de l'API", async () => {
    renderWithShell(<CashDepositsScreen />, ORGANIZER);
    await chooseEvent();
    await screen.findByText('BORD-2026-12-0042');
    await userEvent.click(screen.getByRole('button', { name: 'Demander un dépôt' }));
    await userEvent.type(screen.getByLabelText(/Montant \(XOF\)/), '100');
    await userEvent.type(screen.getByLabelText(/Référence du bordereau/), 'B');
    post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
  });
});

describe('sans droit', () => {
  it("sans le droit de demander : la liste reste lisible, aucun bouton d'écriture", async () => {
    mockDenied.push('requestCashDeposit');
    renderWithShell(<CashDepositsScreen />, ORGANIZER);
    await chooseEvent();
    await screen.findByText('BORD-2026-12-0042');
    expect(screen.queryByRole('button', { name: 'Demander un dépôt' })).not.toBeInTheDocument();
  });

  it('un rôle sans la lecture voit un refus et aucun appel', () => {
    renderWithShell(<CashDepositsScreen />, { roles: ['SUPERVISOR'] });
    expect(get.mock.calls.some((c) => c[0] === 'listCashDeposits')).toBe(false);
    expect(screen.queryByRole('button', { name: 'Demander un dépôt' })).not.toBeInTheDocument();
  });
});

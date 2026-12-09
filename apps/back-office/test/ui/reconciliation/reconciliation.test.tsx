jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { ReconciliationPage } from '@/features/reconciliation/reconciliation-page';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';
import { EVENT, EVENT_ID, LEDGER_ID, page, routeGet } from '../finance/support';

const mockGet = bffGet as jest.Mock;

const RECONCILIATION = {
  data: [
    {
      account_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      currency: 'XOF',
      lines_total: 10,
      lines_unmatched: 3,
      statement_date: '2026-12-13',
      statement_balance: 70000,
      ledger_balance: 65000,
      reconciled: false,
    },
  ],
};
const BALANCES = {
  wallet_count: 42,
  paid_total: 1000,
  promo_total: 500,
  as_of: '2026-12-13T10:00:00Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.pathname = '/fr/reconciliation';
  navigationSpies.search = '';
});

describe('rapprochement (OPE-16, ORG-22)', () => {
  test('prestataire : l’événement se choisit dans une liste, sans saisie libre', async () => {
    routeGet(mockGet, { listEvents: page([EVENT]) });
    renderWithShell(<ReconciliationPage />, { roles: ['OPERATOR_ADMIN'] });
    expect(
      screen.getByText('Choisissez un événement pour rapprocher son grand livre.'),
    ).toBeInTheDocument();
    const box = await screen.findByRole('combobox', { name: /Événement/ });
    await userEvent.click(box);
    await userEvent.click(await screen.findByRole('option', { name: /Festival A/ }));
    expect(navigationSpies.replace).toHaveBeenCalledWith(`/fr/reconciliation?event=${EVENT_ID}`);
    expect(mockGet).not.toHaveBeenCalledWith('getEvent', expect.objectContaining({ event_id: '' }));
  });

  test('organisateur : ?event= charge le rapprochement du grand livre de l’événement', async () => {
    navigationSpies.search = `event=${EVENT_ID}`;
    routeGet(mockGet, {
      listEvents: page([EVENT]),
      getLedgerReconciliation: (p: Record<string, unknown> | undefined) =>
        p?.ledger_id === LEDGER_ID ? RECONCILIATION : undefined,
    });
    renderWithShell(<ReconciliationPage />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/70\s000\sFCFA/)).toBeInTheDocument();
    expect(screen.getByText(/65\s000\sFCFA/)).toBeInTheDocument();
    expect(screen.getByText('Non rapproché')).toBeInTheDocument();
  });

  test('onglet des soldes restants et son export CSV', async () => {
    navigationSpies.search = `event=${EVENT_ID}&tab=balances`;
    routeGet(mockGet, { listEvents: page([EVENT]), getEventRemainingBalances: BALANCES });
    renderWithShell(<ReconciliationPage />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CSV/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Soldes restants' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('un superviseur ne voit pas l’onglet des soldes', async () => {
    navigationSpies.search = `event=${EVENT_ID}`;
    routeGet(mockGet, { listEvents: page([EVENT]), getLedgerReconciliation: RECONCILIATION });
    renderWithShell(<ReconciliationPage />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/70\s000\sFCFA/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Soldes restants' })).not.toBeInTheDocument();
  });

  test('refus de l’API sur l’événement : affiché, aucun rapprochement', async () => {
    navigationSpies.search = `event=${EVENT_ID}`;
    routeGet(mockGet, {
      listEvents: page([]),
      getEvent: new ApiFailure({ status: 404, code: 'NOT_FOUND' }),
    });
    renderWithShell(<ReconciliationPage />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalledWith('getLedgerReconciliation', expect.anything());
    expect(screen.queryByText(/70\s000/)).not.toBeInTheDocument();
  });

  test('sans droit sur le rapprochement : accès refusé, aucune lecture', () => {
    routeGet(mockGet, {});
    renderWithShell(<ReconciliationPage />, { roles: ['MERCHANT_ADMIN'] });
    expect(mockGet).not.toHaveBeenCalled();
  });
});

jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { FinancePage } from '@/features/finance/finance-page';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';
import { EVENT_ID, ORGANIZER_ID, routeGet } from './support';

const mockGet = bffGet as jest.Mock;
const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
  URL.createObjectURL = jest.fn(() => 'blob:x');
  URL.revokeObjectURL = jest.fn();
  HTMLAnchorElement.prototype.click = jest.fn();
});

/** `Response` n'existe pas sous jsdom : réponse minimale de `fetch`. */
function csv(headers: Record<string, string>, status = 200, body = 'a,b') {
  const h = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k: string) => h.get(k.toLowerCase()) ?? null },
    blob: async () => new Blob([body]),
    json: async () => JSON.parse(body) as unknown,
  };
}

describe('rapprochement', () => {
  test('un bloc par compte, valeurs de l’API', async () => {
    navigationSpies.search = 'tab=reconciliation';
    routeGet(mockGet, {
      getLedgerReconciliation: {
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
      },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/70\s000\sFCFA/)).toBeInTheDocument();
    expect(screen.getByText(/65\s000\sFCFA/)).toBeInTheDocument();
    expect(screen.getByText('Non rapproché')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  test('le compte est désigné par 8 caractères, jamais par l’identifiant entier', async () => {
    navigationSpies.search = 'tab=reconciliation';
    routeGet(mockGet, {
      getLedgerReconciliation: {
        data: [
          {
            account_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            currency: 'XOF',
            lines_total: 1,
            lines_unmatched: 0,
            statement_date: null,
            statement_balance: null,
            ledger_balance: 0,
            reconciled: true,
          },
        ],
      },
    });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/Compte bbbbbbbb\b/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  });

  test('état vide', async () => {
    navigationSpies.search = 'tab=reconciliation';
    routeGet(mockGet, { getLedgerReconciliation: { data: [] } });
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText('Aucun compte à rapprocher.')).toBeInTheDocument();
  });
});

describe('export comptable', () => {
  beforeEach(() => {
    navigationSpies.search = 'tab=export';
    routeGet(mockGet, {});
  });

  test('paramètres entity, from, to ; succès : lignes non mappées affichées', async () => {
    fetchMock.mockResolvedValue(
      csv({
        'Content-Disposition': 'attachment; filename="export-2026.csv"',
        'X-Unmapped-Count': '2',
      }),
    );
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: "Télécharger l'export" }));
    expect(await screen.findByText(/export-2026\.csv/)).toBeInTheDocument();
    expect(screen.getByText(/2 ligne\(s\) non mappée\(s\)/)).toBeInTheDocument();
    const url = new URL(fetchMock.mock.calls[0]![0] as string, 'http://x');
    expect(url.pathname).toBe('/api/bff/exportAccounting');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      entity: ORGANIZER_ID,
      from: '2026-12-12',
      to: '2026-12-14',
    });
  });

  test('erreur de l’API : ErrorBanner, pas de fichier', async () => {
    fetchMock.mockResolvedValue(
      csv(
        { 'Content-Type': 'application/problem+json' },
        400,
        JSON.stringify({ code: 'VALIDATION_FAILED' }),
      ),
    );
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: "Télécharger l'export" }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  test('OPERATOR_ADMIN : prestataire proposé, entity = operator_id', async () => {
    fetchMock.mockResolvedValue(csv({}));
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    const select = await screen.findByRole('combobox', { name: 'Entité' });
    expect(select).toHaveDisplayValue('Prestataire');
    await userEvent.click(screen.getByRole('button', { name: "Télécharger l'export" }));
    const url = new URL(fetchMock.mock.calls[0]![0] as string, 'http://x');
    expect(url.searchParams.get('entity')).toBe('11111111-1111-4111-8111-111111111111');
  });

  // ADR-424 : le téléchargement refusé faute de connexion récente propose de se reconnecter, puis reprend seul.
  test('REAUTH_REQUIRED : invite, puis reprise du même format après la reconnexion', async () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    fetchMock
      .mockResolvedValueOnce(csv({}, 401, JSON.stringify({ code: 'REAUTH_REQUIRED' })))
      .mockResolvedValueOnce(csv({}));
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: "Télécharger l'export" }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    expect(open).toHaveBeenCalledWith('/auth/reauth', 'bo-reauth', expect.any(String));
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'bo-reauth-done' },
        }),
      );
    });
    expect(await screen.findByText(/Fichier téléchargé/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Se réauthentifier' })).toBeNull();
    open.mockRestore();
  });
});

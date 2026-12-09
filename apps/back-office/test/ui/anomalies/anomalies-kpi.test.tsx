jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { AnomaliesList } from '@/features/anomalies/anomalies-list';
import { renderWithShell } from '../support/render';

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

const mockGet = bffGet as jest.Mock;
const EVENT = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const row = (n: number, status: string) => ({
  anomaly_id: `c${String(n).padStart(7, '0')}-1111-4111-8111-aaaaaaaaaaaa`,
  status,
  kind: 'CASH_DIFF',
  classifiable: true,
  event_id: EVENT,
  created_at: '2026-12-04T10:00:00Z',
  amount: 100,
  currency: 'XOF',
  media_id: null,
  device_id: null,
  transaction_id: null,
});
const rows = (n: number, status: string) => Array.from({ length: n }, (_, i) => row(i, status));

/** Réponse selon les paramètres : lignes OPEN/RESOLVED, pages de 50 avec curseur si `pages` > 1. */
function serve(counts: { OPEN: number; RESOLVED: number }, pageSize = 50) {
  mockGet.mockImplementation(
    async (op: string, params: { status?: string; cursor?: string; event_id?: string }) => {
      if (op === 'getEvent') return { event_id: EVENT, name: 'Fête', timezone: 'UTC' };
      const status = (params.status ?? 'OPEN') as 'OPEN' | 'RESOLVED';
      const total = counts[status];
      const start = params.cursor ? Number(params.cursor) : 0;
      const n = Math.min(pageSize, total - start);
      const next = start + n;
      return {
        data: rows(Math.max(n, 0), status),
        has_more: next < total,
        next_cursor: next < total ? String(next) : null,
      };
    },
  );
}

const listCalls = () => mockGet.mock.calls.filter((c) => c[0] === 'listAnomalies');

beforeEach(() => mockGet.mockReset());

describe('chiffres clés des anomalies', () => {
  it('3 ouvertes et 2 résolues : les chiffres et les paramètres envoyés', async () => {
    serve({ OPEN: 3, RESOLVED: 2 });
    renderWithShell(<AnomaliesList eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await waitFor(() => expect(screen.getByTestId('kpi-open')).toHaveTextContent('3'));
    await waitFor(() => expect(screen.getByTestId('kpi-resolved')).toHaveTextContent('2'));
    const statuses = listCalls().map((c) => c[1].status);
    expect(statuses).toEqual(expect.arrayContaining(['OPEN', 'RESOLVED']));
    expect(listCalls().filter((c) => c[1].status === 'OPEN')[0][1]).toEqual(
      expect.objectContaining({ event_id: EVENT, status: 'OPEN' }),
    );
  });

  it('le plafond affiche « 500 ou plus »', async () => {
    serve({ OPEN: 900, RESOLVED: 1 });
    renderWithShell(<AnomaliesList eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await waitFor(() => expect(screen.getByTestId('kpi-open')).toHaveTextContent('500 ou plus'));
    expect(screen.getByTestId('kpi-resolved')).toHaveTextContent('1');
  });

  it('une tuile en erreur montre « — » et une alerte, sans masquer la liste', async () => {
    mockGet.mockImplementation(async (op: string, params: { status?: string }) => {
      if (op === 'getEvent') return { event_id: EVENT, name: 'Fête', timezone: 'UTC' };
      if (params.status === 'RESOLVED') throw new Error('boom');
      return { data: rows(1, 'OPEN'), has_more: false, next_cursor: null };
    });
    renderWithShell(<AnomaliesList eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await waitFor(() => expect(screen.getByTestId('kpi-open')).toHaveTextContent('1'));
    await waitFor(() => expect(screen.getByTestId('kpi-resolved')).toHaveTextContent('—'));
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(screen.getByText('Écart de caisse', { selector: 'td' })).toBeInTheDocument();
  });

  it('type et période actifs dans la liste sont transmis aux deux comptages', async () => {
    serve({ OPEN: 3, RESOLVED: 2 });
    renderWithShell(<AnomaliesList eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await waitFor(() => expect(screen.getByTestId('kpi-open')).toHaveTextContent('3'));
    await pick('Type', /Écart de caisse/);
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-12-01T08:00' } });
    fireEvent.change(screen.getByLabelText('Au'), { target: { value: '2026-12-02T20:00' } });
    mockGet.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    await waitFor(() => {
      for (const status of ['OPEN', 'RESOLVED']) {
        const call = listCalls().find(
          (c) => c[1].status === status && c[1].kind === 'CASH_DIFF' && c[1].from && c[1].to,
        );
        expect(call).toBeDefined();
        expect(call![1].from).toMatch(/^2026-12-01T/);
        expect(call![1].to).toMatch(/^2026-12-02T/);
      }
    });
  });

  it('sans événement choisi : pas de tuiles', async () => {
    serve({ OPEN: 3, RESOLVED: 2 });
    renderWithShell(<AnomaliesList />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findAllByText('Écart de caisse', { selector: 'td' });
    expect(screen.queryByTestId('anomalies-kpi')).not.toBeInTheDocument();
  });
});

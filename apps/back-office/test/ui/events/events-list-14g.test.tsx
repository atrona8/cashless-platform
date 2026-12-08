jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { EventsList } from '@/features/events/events-list';
import { renderWithShell, DEMO_OPERATOR_ID } from '../support/render';

const mockGet = bffGet as jest.Mock;
const ev = (id: string, status: string) => ({
  event_id: id,
  operator_id: DEMO_OPERATOR_ID,
  organizer_id: 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb',
  name: `Fête ${id}`,
  currency: 'XOF',
  timezone: 'UTC',
  status,
  starts_at: null,
  ends_at: null,
});
const ROWS = [ev('e1', 'DRAFT'), ev('e2', 'LIVE'), ev('e3', 'CLOSED')];

function reads(countFor: (status: string | undefined) => number, conds?: Record<string, unknown>) {
  mockGet.mockImplementation(async (op: string, p: Record<string, unknown>) => {
    if (op === 'listEvents') {
      if (p.status) {
        const n = countFor(p.status as string);
        return {
          data: Array.from({ length: Math.min(n, 50) }, (_, i) => ev(`x${i}`, p.status as string)),
          has_more: n > 50,
          next_cursor: n > 50 ? 'c' : null,
        };
      }
      return { data: ROWS, has_more: false, next_cursor: null };
    }
    if (op === 'getEventStatusConditions') {
      return (
        conds?.[p.event_id as string] ?? [{ code: 'A', met: true, detail: '', source: 'DATABASE' }]
      );
    }
    return {};
  });
}

beforeEach(() => mockGet.mockReset());

describe('liste des événements 14g', () => {
  it('chiffres par statut = lectures filtrées par status envoyées au relais', async () => {
    reads((s) => (s === 'LIVE' ? 3 : s === 'DRAFT' ? 1 : 0));
    renderWithShell(<EventsList />, { roles: ['ORGANIZER_ADMIN'] });
    const kpi = await screen.findByRole('region', { name: 'Événements par statut' });
    const live = within(kpi).getByRole('button', { name: /En cours/ });
    await waitFor(() => expect(live).toHaveTextContent('3'));
    for (const s of ['DRAFT', 'LIVE', 'CLOSING', 'RECONCILING', 'SETTLING', 'CLOSED']) {
      expect(mockGet).toHaveBeenCalledWith(
        'listEvents',
        expect.objectContaining({ operator_id: DEMO_OPERATOR_ID, status: s, limit: 50 }),
      );
    }
  });

  it('« 500 ou plus » au plafond', async () => {
    reads((s) => (s === 'LIVE' ? 9999 : 0));
    renderWithShell(<EventsList />, { roles: ['ORGANIZER_ADMIN'] });
    const kpi = await screen.findByRole('region', { name: 'Événements par statut' });
    const live = within(kpi).getByRole('button', { name: /En cours/ });
    await waitFor(() => expect(live).toHaveTextContent(/500/));
    expect(live.textContent).not.toMatch(/^En cours\d+$/);
    expect(
      mockGet.mock.calls.filter((c) => c[0] === 'listEvents' && c[1].status === 'LIVE'),
    ).toHaveLength(10);
  });

  it('étape suivante : prête, conditions manquantes, CLOSED sans lecture', async () => {
    reads(() => 0, {
      e2: [
        { code: 'A', met: false, detail: '', source: 'DATABASE' },
        { code: 'B', met: false, detail: '', source: 'DATABASE' },
      ],
    });
    renderWithShell(<EventsList />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByRole('link', { name: 'Fête e1' });
    const row = (n: string) => screen.getByRole('link', { name: n }).closest('tr')!;
    await waitFor(() => expect(row('Fête e1')).toHaveTextContent('Prête'));
    expect(row('Fête e2')).toHaveTextContent('2 conditions manquantes');
    expect(row('Fête e3')).toHaveTextContent('—');
    const condCalls = mockGet.mock.calls.filter((c) => c[0] === 'getEventStatusConditions');
    expect(condCalls.map((c) => c[1].event_id).sort()).toEqual(['e1', 'e2']);
    expect(condCalls.find((c) => c[1].event_id === 'e1')![1].to).toBe('LIVE');
  });
});

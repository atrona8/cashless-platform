jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { AudienceScreen } from '@/features/audience/audience-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EV = '33333333-3333-4333-8333-333333333333';
const BANDS = ['UNDER_18', '18_24', '25_34', '35_44', '45_54', '55_PLUS'];
const SEXES = ['FEMALE', 'MALE', 'UNDISCLOSED'];
const cells = BANDS.flatMap((age_band, i) =>
  SEXES.map((sex, j) => {
    const masked = (i + j) % 3 === 0;
    return { age_band, sex, count: masked ? null : 5 + i * 10 + j, masked };
  }),
);
const stats = { event_id: EV, age_reference_date: '2026-12-12', min_cell_size: 5, cells };

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue(stats);
});

describe('public de l’événement', () => {
  it('6 tranches × 3 sexes ; cases masquées « < 5 », jamais 0 ; aucun total', async () => {
    renderWithShell(<AudienceScreen eventId={EV} />, { roles: ['ORGANIZER_ADMIN'] });
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(7);
    const body = rows.slice(1).flatMap((r) => within(r).getAllByRole('cell'));
    expect(body).toHaveLength(18);
    const masked = cells.filter((c) => c.masked).length;
    expect(body.filter((c) => c.textContent === '< 5')).toHaveLength(masked);
    expect(body.some((c) => c.textContent === '0')).toBe(false);
    expect(within(table).queryByText(/total/i)).toBeNull();
    expect(screen.queryByText(/total/i)).not.toBeNull(); // la note : « Aucun total n’est affiché »
    const shown = body.map((c) => c.textContent).filter((x) => x !== '< 5');
    expect(shown).toEqual(cells.filter((c) => !c.masked).map((c) => String(c.count)));
    expect(screen.getByText('Âge calculé au 2026-12-12.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getEventAudienceStats', { event_id: EV });
  });

  it('une case absente de la réponse reste masquée (jamais un 0)', async () => {
    get.mockResolvedValue({ ...stats, cells: cells.slice(1) });
    renderWithShell(<AudienceScreen eventId={EV} />, { roles: ['OPERATOR_ADMIN'] });
    const table = await screen.findByRole('table');
    expect(within(table).queryByText('0')).toBeNull();
  });

  it.each(['SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN', 'PERSONALIZER'] as const)(
    '%s : écran refusé, aucune lecture',
    (role) => {
      renderWithShell(<AudienceScreen eventId={EV} />, { roles: [role] });
      expect(screen.queryByRole('table')).toBeNull();
      expect(get).not.toHaveBeenCalled();
    },
  );
});

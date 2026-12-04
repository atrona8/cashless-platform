import { act, screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { StatementLines } from '@/features/finance/statement-lines';
import type { FinanceEvent } from '@/features/finance/use-finance-event';
import { renderWithShell } from '../support/render';
import { EVENT, page, routeGet } from '../finance/support';

jest.mock('@/lib/api/bff-client', () => ({
  ...jest.requireActual('@/lib/api/bff-client'),
  bffGet: jest.fn(),
}));
const mockGet = bffGet as jest.Mock;

/** Retouche WP12 : la requête des lignes ne part qu'avec le droit `listStatementLines`. */
describe('lignes de relevé : aucune requête sans le droit', () => {
  beforeEach(() => jest.clearAllMocks());

  it('SUPERVISOR : rien affiché et aucune requête listStatementLines', async () => {
    routeGet(mockGet, { listStatementLines: page([]) });
    const { container } = renderWithShell(
      <StatementLines event={EVENT as unknown as FinanceEvent} accounts={[]} />,
      { roles: ['SUPERVISOR'] },
    );
    await act(async () => {});
    expect(container).toBeEmptyDOMElement();
    expect(mockGet.mock.calls.filter(([op]) => op === 'listStatementLines')).toHaveLength(0);
  });

  it('ORGANIZER_ADMIN : la requête part et le titre est affiché', async () => {
    routeGet(mockGet, { listStatementLines: page([]) });
    renderWithShell(<StatementLines event={EVENT as unknown as FinanceEvent} accounts={[]} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    expect(await screen.findByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(mockGet.mock.calls.filter(([op]) => op === 'listStatementLines')).toHaveLength(1);
  });
});

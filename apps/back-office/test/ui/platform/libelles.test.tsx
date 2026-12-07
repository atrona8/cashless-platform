jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { CashPosition } from '@/features/platform/cash-position';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EV = 'abc12345-aaaa-4bbb-8ccc-0123456789ab';
const OP = 'def67890-aaaa-4bbb-8ccc-0123456789ab';

describe('libellés d’identifiants (platform)', () => {
  it('événement et prestataire : identifiant abrégé, identifiant complet en title', async () => {
    get.mockImplementation((op: string) =>
      Promise.resolve(
        op === 'getPlatformCashPosition'
          ? {
              currency: 'XOF',
              total: 0,
              events: [{ event_id: EV, ledger_id: 'l', operator_id: OP, accounts: [] }],
            }
          : {},
      ),
    );
    renderWithShell(<CashPosition />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText('abc12345')).toHaveAttribute('title', EV);
    expect(screen.getByText('def67890')).toHaveAttribute('title', OP);
  });
});

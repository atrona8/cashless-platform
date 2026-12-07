jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { CashPosition } from '@/features/platform/cash-position';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EV1 = '00000000-0000-4000-8000-0000000000e1';
const OP1 = '00000000-0000-4000-8000-0000000000a1';
const position = {
  currency: 'XOF',
  total: 987654, // volontairement différent de la somme des comptes : rien n'est recalculé
  events: [
    {
      event_id: EV1,
      ledger_id: '00000000-0000-4000-8000-0000000000f1',
      operator_id: OP1,
      accounts: [
        { account_code: 'CASH_HELD', balance: 1000 },
        { account_code: 'FLOAT', balance: 250 },
      ],
    },
  ],
};

beforeEach(() => jest.clearAllMocks());

describe('trésorerie de la plateforme', () => {
  it('affiche le total de l API tel quel et les comptes par événement', async () => {
    get.mockResolvedValue(position);
    const r = renderWithShell(<CashPosition />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByTitle(EV1)).toHaveTextContent('00000000');
    expect(get).toHaveBeenCalledWith('getPlatformCashPosition', {});
    // Total rendu depuis `total`, jamais calculé depuis les comptes (1 250).
    expect(screen.getByText(/987\s?654/)).toBeInTheDocument();
    expect(screen.queryByText(/1\s?250/)).not.toBeInTheDocument();
    expect(screen.getByText(/CASH_HELD/)).toBeInTheDocument();
    expect(r.container.querySelector('[style]')).toBeNull();
  });

  it('sans événement : texte vide ; erreur : bandeau', async () => {
    get.mockResolvedValue({ ...position, events: [] });
    const r = renderWithShell(<CashPosition />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText('Aucun événement ne porte de solde.')).toBeInTheDocument();
    r.unmount();
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<CashPosition />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('un administrateur de prestataire : accès refusé, aucun appel', () => {
    renderWithShell(<CashPosition />, { roles: ['OPERATOR_ADMIN'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByText('Trésorerie de la plateforme')).not.toBeInTheDocument();
  });

  it('en anglais', async () => {
    get.mockResolvedValue(position);
    renderWithShell(<CashPosition />, { roles: ['PLATFORM_ADMIN'], locale: 'en' });
    expect(await screen.findByText('Platform cash position')).toBeInTheDocument();
  });
});

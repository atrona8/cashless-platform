jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { PlatformOverviewTiles } from '@/features/platform-overview/platform-overview';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const overview = (over: Record<string, unknown> = {}) => ({
  pending_approvals: { count: 7, by_action: [{ action: 'ADJUSTMENT', count: 5 }] },
  open_anomalies: { count: 3, by_kind: [{ kind: 'CASH_DIFF', count: 3 }] },
  closing_events: { count: 2 },
  royalty: [
    { status: 'TO_PAY', currency: 'XOF', count: 4, amount_ttc: 123456 },
    { status: 'PAID', currency: 'EUR', count: 1, amount_ttc: 500 },
  ],
  operators_total: 12,
  truncated: false,
  computed_at: '2026-12-10T10:00:00Z',
  ...over,
});

beforeEach(() => jest.resetAllMocks());

describe('PLT-01 : tuiles de la vue plateforme', () => {
  it('rend les chiffres de l API tels quels, par action, par type, par statut et devise', async () => {
    get.mockResolvedValue(overview());
    const r = renderWithShell(<PlatformOverviewTiles />, { roles: ['PLATFORM_ADMIN'] });
    await screen.findByText('Approbations en attente');
    const tiles = screen.getByTestId('platform-overview');
    expect(get).toHaveBeenCalledWith('getPlatformOverview', {});
    expect(within(tiles).getByText('Approbations en attente').nextSibling).toHaveTextContent('7');
    expect(within(tiles).getByText('Anomalies ouvertes').nextSibling).toHaveTextContent('3');
    expect(within(tiles).getByText('Événements en clôture').nextSibling).toHaveTextContent('2');
    expect(within(tiles).getByText('Ajustement')).toBeInTheDocument();
    expect(within(tiles).getByText('À payer')).toBeInTheDocument();
    expect(within(tiles).getByText('Payée')).toBeInTheDocument();
    expect(within(tiles).getByText(/123\s?456/)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(r.container.querySelector('[style]')).toBeNull();
  });

  it('tronqué : le bandeau l explique avec le total', async () => {
    get.mockResolvedValue(overview({ truncated: true, operators_total: 350 }));
    renderWithShell(<PlatformOverviewTiles />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByRole('status')).toHaveTextContent(/350 prestataires.*200 premiers/);
  });

  it('erreur : bandeau ; autre rôle : aucune lecture', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    const r = renderWithShell(<PlatformOverviewTiles />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    r.unmount();
    get.mockClear();
    renderWithShell(<PlatformOverviewTiles />, { roles: ['OPERATOR_ADMIN'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByTestId('platform-overview')).not.toBeInTheDocument();
  });

  it('en anglais', async () => {
    get.mockResolvedValue(overview());
    renderWithShell(<PlatformOverviewTiles />, { roles: ['PLATFORM_ADMIN'], locale: 'en' });
    expect(await screen.findByText('Pending approvals')).toBeInTheDocument();
  });
});

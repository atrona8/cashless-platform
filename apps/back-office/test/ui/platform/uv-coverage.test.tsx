jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { UvCoverage } from '@/features/platform-uv-coverage/uv-coverage';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const row = (n: number, gap: number) => ({
  ledger_id: `00000000-0000-4000-8000-0000000000f${n}`,
  event_id: `00000000-0000-4000-8000-0000000000e${n}`,
  currency: 'XOF',
  converted: 5000,
  issued: 5000 + gap,
  wallets_paid: 4000,
  gap,
});

beforeEach(() => jest.clearAllMocks());

describe('couverture des UV', () => {
  it('affiche les lignes et signale l écart par une icône et un texte', async () => {
    get.mockResolvedValue({ items: [row(1, 0), row(2, 300)] });
    const r = renderWithShell(<UvCoverage />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText('Écart à examiner')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listIssuanceCoverage', {});
    expect(screen.getByText('Aucun écart')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'UV converties' })).toBeInTheDocument();
    expect(screen.getByText(/1 grand\(s\) livre\(s\)/)).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /UV/ }).length).toBeGreaterThan(0);
    expect(within(screen.getByTestId('uv-coverage')).getAllByRole('row')).toHaveLength(3);
    expect(r.container.querySelector('[style]')).toBeNull();
  });

  it('sans écart : pas d alerte ; vide : texte ; erreur : bandeau', async () => {
    get.mockResolvedValue({ items: [row(1, 0)] });
    const r = renderWithShell(<UvCoverage />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText('Aucun écart')).toBeInTheDocument();
    expect(screen.queryByText('Écart à examiner')).not.toBeInTheDocument();
    r.unmount();
    get.mockResolvedValue({ items: [] });
    const r2 = renderWithShell(<UvCoverage />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText('Aucune conversion en UV pour le moment.')).toBeInTheDocument();
    r2.unmount();
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<UvCoverage />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('sans le droit : rien et aucun appel', () => {
    renderWithShell(<UvCoverage />, { roles: ['OPERATOR_ADMIN'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByText('Couverture des UV')).not.toBeInTheDocument();
  });

  it('en anglais', async () => {
    get.mockResolvedValue({ items: [row(1, 0)] });
    renderWithShell(<UvCoverage />, { roles: ['PLATFORM_ADMIN'], locale: 'en' });
    expect(await screen.findByText('No gap')).toBeInTheDocument();
  });
});

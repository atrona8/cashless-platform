jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { PspTopupDetail } from '@/features/topups-psp/psp-topup-detail';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const TOPUP = '0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d';
beforeEach(() => get.mockReset());

describe('détail d’une recharge PSP', () => {
  it('rend la recharge sans lien de paiement ni portefeuille', async () => {
    get.mockResolvedValue({
      topup_id: TOPUP,
      status: 'FAILED',
      provider: 'WAVE',
      provider_reference: 'WV-88121',
      amount: 5000,
      currency: 'XOF',
      wallet_id: 'wwwwwwww-1111-4111-8111-aaaaaaaaaaaa',
      checkout_url: 'https://pay.example/secret-checkout',
      failure_reason: 'CARD_DAILY_LIMIT',
      expires_at: '2026-12-10T12:00:00Z',
    });
    renderWithShell(<PspTopupDetail topupId={TOPUP} />);
    expect(await screen.findByText('Échouée')).toBeInTheDocument();
    expect(screen.getByText('WV-88121')).toBeInTheDocument();
    expect(screen.getByText('CARD_DAILY_LIMIT')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getPspTopup', { topup_id: TOPUP });
    expect(document.body.innerHTML).not.toContain('secret-checkout');
    expect(document.body.innerHTML).not.toContain('wwwwwwww');
  });

  it('404 neutre : « Recharge introuvable. » sans dire pourquoi', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND', detail: 'autre prestataire' }));
    renderWithShell(<PspTopupDetail topupId={TOPUP} />);
    expect(await screen.findByText('Recharge introuvable.')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('prestataire');
  });

  it('autre erreur : bandeau avec « Réessayer »', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<PspTopupDetail topupId={TOPUP} />);
    expect(await screen.findByRole('button', { name: /Réessayer/ })).toBeInTheDocument();
  });

  it('chargement, puis rôle sans droit : accès refusé, aucune lecture', () => {
    get.mockReturnValue(new Promise(() => undefined));
    const { unmount } = renderWithShell(<PspTopupDetail topupId={TOPUP} />);
    expect(screen.getByText(/Chargement/)).toBeInTheDocument();
    unmount();
    get.mockReset();
    renderWithShell(<PspTopupDetail topupId={TOPUP} />, { roles: ['OPERATOR_ADMIN'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

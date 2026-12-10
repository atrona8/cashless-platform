jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { BlockedVendorsScreen } from '@/features/supervision/blocked-vendors-screen';
import { SupervisionScreen } from '@/features/supervision/supervision-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import type { StaffProfile } from '@/lib/api/types';

const get = bffGet as jest.Mock;
const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
const sup = (eventId: string | null = EVENT): StaffProfile => ({
  user_id: '22222222-2222-4222-8222-222222222222',
  display_name: 'Superviseur',
  operator_id: DEMO_OPERATOR_ID,
  assignments: eventId
    ? [{ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: eventId }]
    : [{ role: 'SUPERVISOR', scope_type: 'OPERATOR', scope_id: DEMO_OPERATOR_ID }],
});
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const device = (n: number, status: string) => ({ device_id: `d-${n}`, status });

beforeEach(() => jest.clearAllMocks());

describe('poste de supervision SUP-01', () => {
  it("affiche trois cartes, lit l'événement de l'espace et n'offre aucune écriture", async () => {
    get.mockImplementation(async (op: string) =>
      op === 'listDevices'
        ? page([device(1, 'ACTIVE'), device(2, 'ACTIVE'), device(3, 'SUSPENDED')])
        : op === 'listEventStandCalls'
          ? page([])
          : page([{ vendor_id: 'v1' }]),
    );
    const { container } = renderWithShell(<SupervisionScreen />, { profile: sup() });
    expect(await screen.findByText('Actifs : 2')).toBeInTheDocument();
    expect(screen.getByText('Suspendus : 1')).toBeInTheDocument();
    expect(await screen.findByText('Vendeurs bloqués : 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rechercher un bracelet' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /terminaux de l'événement/i }).getAttribute('href'),
    ).toBe(`/fr/devices?eventId=${EVENT}`);
    for (const [op, params] of get.mock.calls) {
      expect(params.event_id).toBe(EVENT);
      expect(['listDevices', 'listEventBlockedVendors', 'listEventStandCalls']).toContain(op);
    }
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('[style]')).toBeNull();
  });

  it("14m : une carte mène aux demandes d'annulation de l'événement de l'espace", async () => {
    get.mockImplementation(async () => page([]));
    renderWithShell(<SupervisionScreen />, { profile: sup() });
    const link = await screen.findByRole('link', { name: /voir les demandes d.annulation/i });
    expect(link.getAttribute('href')).toBe(`/fr/events/${EVENT}/sale-reversal-requests`);
  });

  it("une carte en erreur n'empêche pas les autres", async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listDevices') throw new ApiFailure({ status: 503, code: 'UNAVAILABLE' });
      return page([]);
    });
    renderWithShell(<SupervisionScreen />, { profile: sup() });
    expect(await screen.findByText('Vendeurs bloqués : 0')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /réessayer/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir le personnel bloqué' })).toBeInTheDocument();
  });

  it("aucun espace SUP d'événement : message, aucune lecture", () => {
    renderWithShell(<SupervisionScreen />, { profile: sup(null) });
    expect(screen.getByText(/Aucun événement n'est rattaché/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('personnel bloqué SUP-07', () => {
  it('liste, heure inconnue, consigne et aucun bouton de déblocage', async () => {
    get.mockResolvedValue(
      page([
        {
          vendor_id: 'v1',
          display_name: 'Awa Diop',
          merchant_id: 'aaaaaaaa-0000-4000-8000-000000000001',
          merchant_name: 'Chez Awa',
          locked_since: '2026-12-01T10:00:00Z',
        },
        {
          vendor_id: 'v2',
          display_name: 'Moussa Ba',
          merchant_id: 'aaaaaaaa-0000-4000-8000-000000000002',
          merchant_name: 'Grill Ba',
          locked_since: null,
        },
      ]),
    );
    const { container } = renderWithShell(<BlockedVendorsScreen />, { profile: sup() });
    expect(await screen.findByText('Awa Diop')).toBeInTheDocument();
    expect(screen.getByText('Moussa Ba')).toBeInTheDocument();
    expect(screen.getByText('heure inconnue')).toBeInTheDocument();
    expect(screen.getByText(/Chez Awa/)).toBeInTheDocument();
    expect(screen.getByText(/appelez le responsable du commerçant/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.textContent).not.toMatch(/débloquer|unlock/i);
    expect(get).toHaveBeenCalledWith(
      'listEventBlockedVendors',
      expect.objectContaining({ event_id: EVENT }),
    );
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('état vide', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<BlockedVendorsScreen />, { profile: sup() });
    expect(await screen.findByText('Aucun vendeur bloqué.')).toBeInTheDocument();
  });

  it('aucun espace SUP : message, aucune lecture', () => {
    renderWithShell(<BlockedVendorsScreen />, { profile: sup(null) });
    expect(screen.getByText(/Aucun événement n'est rattaché/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

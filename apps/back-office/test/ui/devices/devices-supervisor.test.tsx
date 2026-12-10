jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { DeviceDetail } from '@/features/devices/device-detail';
import { DevicesScreen } from '@/features/devices/devices-screen';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';
import type { StaffProfile } from '@/lib/api/types';

const get = bffGet as jest.Mock;
const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
const OTHER = 'eeeeeeee-0000-4000-8000-000000000002';
const sup: StaffProfile = {
  user_id: '22222222-2222-4222-8222-222222222222',
  display_name: 'Superviseur',
  operator_id: DEMO_OPERATOR_ID,
  assignments: [{ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT }],
};
const dev = (status = 'ACTIVE') => ({
  device_id: '00000000-0000-4000-8000-000000000001',
  serial: 'SN-1',
  kind: 'POS',
  app_mode: 'CATALOG_POS',
  os: 'ANDROID',
  personal_phone: false,
  nfc_enabled: true,
  status,
  status_reason: null,
  event_id: EVENT,
  enrolled_at: '2026-12-01T10:00:00Z',
  device_model: { manufacturer: 'Tecno', model: 'Spark' },
  status_history: [],
});
const list = { data: [dev()], has_more: false, next_cursor: null };

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
});

describe('terminaux du superviseur (SUP-03)', () => {
  it('force le filtre event_id de son espace et ne montre aucune écriture', async () => {
    get.mockResolvedValue(list);
    renderWithShell(<DevicesScreen />, { profile: sup });
    expect(await screen.findByText('SN-1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Terminaux de l'événement" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listDevices', expect.objectContaining({ event_id: EVENT }));
    expect(screen.queryByRole('button')).toBeNull();
  });

  it("ignore un eventId d'adresse hors de ses espaces", async () => {
    navigationSpies.search = `eventId=${OTHER}`;
    get.mockResolvedValue(list);
    renderWithShell(<DevicesScreen />, { profile: sup });
    await screen.findByText('SN-1');
    for (const [, params] of get.mock.calls) expect(params.event_id).toBe(EVENT);
  });

  it("accepte un eventId d'adresse qui est l'un de ses espaces", async () => {
    navigationSpies.search = `eventId=${OTHER}`;
    get.mockResolvedValue(list);
    renderWithShell(<DevicesScreen />, {
      profile: {
        ...sup,
        assignments: [
          ...sup.assignments,
          { role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: OTHER },
        ],
      },
    });
    await screen.findByText('SN-1');
    expect(get).toHaveBeenCalledWith('listDevices', expect.objectContaining({ event_id: OTHER }));
  });

  it("aucun espace SUP d'événement : message, aucune lecture", () => {
    renderWithShell(<DevicesScreen />, {
      profile: {
        ...sup,
        assignments: [{ role: 'SUPERVISOR', scope_type: 'OPERATOR', scope_id: DEMO_OPERATOR_ID }],
      },
    });
    expect(screen.getByText(/Aucun événement n'est rattaché/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('détail du terminal du superviseur (SUP-04)', () => {
  it('aucune action de statut ; seule la levée d’un numéro manquant est proposée', async () => {
    get.mockResolvedValue(dev('ACTIVE'));
    renderWithShell(<DeviceDetail deviceId="00000000-0000-4000-8000-000000000001" />, {
      profile: sup,
    });
    await screen.findByRole('heading', { name: /SN-1/ });
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Lever le numéro']);
  });

  it("404 : terminal introuvable dans l'événement", async () => {
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<DeviceDetail deviceId="00000000-0000-4000-8000-000000000001" />, {
      profile: sup,
    });
    expect(
      await screen.findByText('Terminal introuvable dans votre événement.'),
    ).toBeInTheDocument();
  });
});

describe('non-régression opérateur', () => {
  it('OPERATOR_ADMIN : titre inchangé, aucun filtre imposé, adresse respectée', async () => {
    navigationSpies.search = `eventId=${OTHER}`;
    get.mockResolvedValue(list);
    renderWithShell(<DevicesScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('SN-1');
    expect(screen.getByRole('heading', { name: 'Terminaux' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listDevices', expect.objectContaining({ event_id: OTHER }));
  });

  it('OPERATOR_ADMIN : les actions du détail restent proposées', async () => {
    get.mockResolvedValue(dev('ACTIVE'));
    renderWithShell(<DeviceDetail deviceId="00000000-0000-4000-8000-000000000001" />, {
      roles: ['OPERATOR_ADMIN'],
    });
    await screen.findByRole('heading', { name: /SN-1/ });
    expect(screen.getByRole('button', { name: /suspendre/i })).toBeInTheDocument();
  });
});

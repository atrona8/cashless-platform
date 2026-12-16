jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { ClosingScreen } from '@/features/closing/closing-track';
import { renderWithShell } from '../support/render';
import { EVENT_ID, getImpl, world } from './fixtures';

const get = bffGet as jest.Mock;
const dev = (serial: string, caught_up: boolean) => ({
  device_id: `00000000-0000-4000-8000-00000000${serial.slice(-4).padStart(4, '0')}`,
  serial,
  caught_up,
  reason: caught_up ? null : 'OFFLINE',
});

function setup(status: string, sync: () => Promise<unknown>) {
  const base = getImpl(world({ status }));
  get.mockImplementation(async (op: string, p?: Record<string, string>) =>
    op === 'getEventDeviceSyncStatus' ? sync() : base(op, p),
  );
  return renderWithShell(<ClosingScreen eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
}

beforeEach(() => jest.clearAllMocks());

describe('terminaux à remonter (ORG-17)', () => {
  it.each(['CLOSING', 'RECONCILING'])(
    'avant la demande (%s) : terminaux manquants nommés, bouton non bloqué',
    async (status) => {
      setup(status, async () => ({
        sync_deadline: null,
        devices: [dev('SN-0001', false), dev('SN-0002', true)],
      }));
      expect(
        await screen.findByText(/Terminaux qui n'ont pas tout envoyé : 1/),
      ).toBeInTheDocument();
      expect(screen.getByText(/SN-0001/)).toBeInTheDocument();
      expect(screen.queryByText(/SN-0002/)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Passer à/ })).toBeEnabled();
      expect(get).toHaveBeenCalledWith('getEventDeviceSyncStatus', { event_id: EVENT_ID });
    },
  );

  it('tous remontés', async () => {
    setup('RECONCILING', async () => ({ sync_deadline: null, devices: [dev('SN-0002', true)] }));
    expect(await screen.findByText(/Tous les terminaux ont envoyé/)).toBeInTheDocument();
  });

  it('chargement puis erreur', async () => {
    setup('RECONCILING', () => new Promise(() => undefined));
    expect(await screen.findByText(/Chargement des terminaux à remonter/)).toBeInTheDocument();
  });

  it('erreur de lecture : bandeau, écran non bloqué', async () => {
    setup('RECONCILING', async () => {
      throw new ApiFailure({ status: 500, code: 'INTERNAL' });
    });
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Passer à/ })).toBeEnabled();
  });

  it('absent aux autres étapes', async () => {
    setup('LIVE', async () => ({ sync_deadline: null, devices: [dev('SN-0001', false)] }));
    await screen.findByRole('button', { name: /Passer à/ });
    expect(screen.queryByText(/n'ont pas tout envoyé/)).not.toBeInTheDocument();
  });
});

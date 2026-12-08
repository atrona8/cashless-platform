jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { DeviceDetail } from '@/features/devices/device-detail';
import { DevicesScreen } from '@/features/devices/devices-screen';
import { PhoneModelsScreen } from '@/features/devices/phone-models-screen';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const dev = (n: number, nfc: string | undefined, status = 'ACTIVE') => ({
  device_id: `00000000-0000-4000-8000-00000000000${n}`,
  serial: `SN-${n}`,
  kind: 'POS',
  app_mode: 'CATALOG_POS',
  os: 'ANDROID',
  personal_phone: false,
  nfc_enabled: true,
  status,
  status_reason: null,
  event_id: null,
  pos_id: null,
  station_name: null,
  app_version: '1.0',
  attestation_kind: null,
  attestation_security_level: null,
  enrolled_at: '2026-12-01T10:00:00Z',
  last_seen_at: null,
  cert_not_after: null,
  device_model: { manufacturer: 'Tecno', model: 'Spark' },
  ...(nfc ? { nfc_level: nfc } : {}),
});

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
});

describe('terminaux', () => {
  it('états en mots colorés, sans pastille ni attribut style', async () => {
    get.mockResolvedValue({
      data: [
        dev(1, 'RECOMMENDED'),
        dev(2, 'RECOMMENDED', 'SUSPENDED'),
        dev(3, undefined, 'REVOKED'),
      ],
      has_more: false,
      next_cursor: null,
    });
    const { container } = renderWithShell(<DevicesScreen />);
    expect(await screen.findByText('SN-1')).toBeInTheDocument();
    expect(screen.getByText('Actif', { selector: 'span' }).className).toMatch(/text-green/);
    expect(screen.getByText('Suspendu', { selector: 'span' }).className).toMatch(/text-orange/);
    expect(screen.getByText('Révoqué', { selector: 'span' }).className).toMatch(/text-red/);
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('affiche les niveaux NFC en signalement, sans aucune action', async () => {
    get.mockResolvedValue({
      data: [dev(1, 'TOLERATED'), dev(2, 'UNTESTED'), dev(3, 'RECOMMENDED')],
      has_more: false,
      next_cursor: null,
    });
    renderWithShell(<DevicesScreen />);
    expect(await screen.findByText('SN-1')).toBeInTheDocument();
    expect(screen.getByText('Toléré').className).toMatch(/orange/);
    expect(screen.getByText('Non testé').className).toMatch(/ink2/);
    expect(screen.getByText('Recommandé').className).toMatch(/green/);
    expect(screen.getAllByText('Actif')).toHaveLength(4);
    expect(screen.getAllByText('Tecno Spark')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /SN-1/ })).toHaveAttribute(
      'href',
      '/fr/devices/00000000-0000-4000-8000-000000000001',
    );
    expect(screen.queryAllByRole('button', { name: /suspendre|révoquer|bloquer/i })).toHaveLength(
      0,
    );
  });

  it('transmet le filtre d événement et montre un état vide propre', async () => {
    navigationSpies.search = 'eventId=aaaaaaaa-0000-4000-8000-000000000000';
    get.mockResolvedValue({ data: [], has_more: false, next_cursor: null });
    renderWithShell(<DevicesScreen />);
    expect(await screen.findByText('Aucun terminal pour ce filtre.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listDevices',
      expect.objectContaining({ event_id: 'aaaaaaaa-0000-4000-8000-000000000000' }),
    );
  });

  it('la fiche d un terminal suspendu propose réactiver et révoquer, jamais d action NFC', async () => {
    get.mockResolvedValue({
      ...dev(1, 'TOLERATED', 'SUSPENDED'),
      status_history: [
        {
          from_status: null,
          to_status: 'ACTIVE',
          reason: null,
          actor_id: null,
          at: '2026-12-01T10:00:00Z',
        },
      ],
    });
    renderWithShell(<DeviceDetail deviceId="00000000-0000-4000-8000-000000000001" />);
    expect(await screen.findByText('Terminal SN-1')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getDevice', {
      device_id: '00000000-0000-4000-8000-000000000001',
    });
    expect(screen.getByText('Toléré')).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Réactiver',
      'Révoquer',
    ]);
  });
});

describe('modèles de téléphone', () => {
  it('liste en lecture seule avec niveaux', async () => {
    get.mockResolvedValue({
      data: [
        {
          manufacturer: 'Samsung',
          model: 'A14',
          nfc_level: 'RECOMMENDED',
          measured_at: '2026-11-02',
          updated_at: '2026-11-02T00:00:00Z',
        },
        {
          manufacturer: 'Itel',
          model: 'P40',
          nfc_level: 'TOLERATED',
          measured_at: '2026-11-03',
          updated_at: '2026-11-03T00:00:00Z',
        },
      ],
      has_more: false,
      next_cursor: null,
    });
    renderWithShell(<PhoneModelsScreen />);
    expect(await screen.findByText('Samsung')).toBeInTheDocument();
    expect(screen.getByText('Recommandé').className).toMatch(/green/);
    expect(screen.getByText('Toléré').className).toMatch(/orange/);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('état vide propre', async () => {
    get.mockResolvedValue({ data: [], has_more: false, next_cursor: null });
    renderWithShell(<PhoneModelsScreen />);
    expect(await screen.findByText('Aucun modèle de téléphone enregistré.')).toBeInTheDocument();
  });
});

describe('libellé des objets', () => {
  it('événement du terminal : identifiant abrégé, identifiant complet en title', async () => {
    const EVENT = 'aaaaaaaa-0000-4000-8000-000000000000';
    get.mockResolvedValue({
      data: [{ ...dev(1, 'RECOMMENDED'), event_id: EVENT }],
      has_more: false,
      next_cursor: null,
    });
    renderWithShell(<DevicesScreen />);
    expect((await screen.findAllByTitle(EVENT))[0]).toHaveTextContent('aaaaaaaa');
  });
});

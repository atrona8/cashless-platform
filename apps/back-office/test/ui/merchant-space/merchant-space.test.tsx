jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import { Shell } from '@/app/[locale]/(staff)/shell/shell';
import { MerchantDashboard } from '@/features/merchant-space/merchant-dashboard';
import { MerchantEventsScreen } from '@/features/merchant-space/merchant-events-screen';
import { MerchantStatement } from '@/features/merchant-space/merchant-statement';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const EV1 = '16f8c5d4-0000-4000-8000-000000000001';
const EV2 = '16f8c5d4-0000-4000-8000-000000000002';
const POS1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const PART1 = 'bbbbbbbb-0000-4000-8000-000000000001';

const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};
const page = (data: unknown[], more = false) => ({
  data,
  has_more: more,
  next_cursor: more ? 'c2' : null,
});
const event = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  event_id: id,
  participation_id: id === EV1 ? PART1 : 'bbbbbbbb-0000-4000-8000-000000000002',
  name,
  status: 'LIVE',
  starts_at: '2026-12-10T10:00:00Z',
  ends_at: '2026-12-12T22:00:00Z',
  timezone: 'Africa/Dakar',
  ...over,
});
const sale = (n: number, amount: number, status = 'VALID', pos: string | null = POS1) => ({
  transaction_id: `cccccccc-0000-4000-8000-00000000000${n}`,
  event_id: EV1,
  occurred_at: '2026-12-10T12:30:00Z',
  amount,
  currency: 'XOF',
  pos_id: pos,
  merchant_id: MERCHANT,
  vendor_id: null,
  device_id: null,
  source: 'ONLINE',
  channel: 'NFC',
  status,
});

beforeEach(() => {
  jest.clearAllMocks();
  get.mockReset();
  sessionStorage.clear();
  navigationSpies.pathname = '/fr/merchant';
  navigationSpies.search = '';
});

describe('Mes événements (MCH-01)', () => {
  it('liste filtrée au commerçant de l’espace, avec les trois liens', async () => {
    get.mockResolvedValue(page([event(EV1, 'Nuits de Gorée'), event(EV2, 'Marché de nuit')]));
    renderWithShell(<MerchantEventsScreen />, { profile });
    expect(await screen.findByText('Nuits de Gorée')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listMerchantEvents',
      expect.objectContaining({ merchant_id: MERCHANT }),
    );
    const row = screen.getByText('Nuits de Gorée').closest('tr') as HTMLElement;
    expect(within(row).getByRole('link', { name: 'Tableau de bord' })).toHaveAttribute(
      'href',
      `/fr/merchant/events/${EV1}`,
    );
    expect(within(row).getByRole('link', { name: 'Ventes' })).toHaveAttribute(
      'href',
      `/fr/sales?eventId=${EV1}`,
    );
    expect(within(row).getByRole('link', { name: 'Relevé' })).toHaveAttribute(
      'href',
      `/fr/merchant/events/${EV1}/statement`,
    );
  });

  it('état vide explicite', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<MerchantEventsScreen />, { profile });
    expect(
      await screen.findByText('Votre commerçant ne participe encore à aucun événement.'),
    ).toBeInTheDocument();
  });

  it('aucun commerçant dans l’espace : message clair, aucune lecture', () => {
    renderWithShell(<MerchantEventsScreen />, { roles: ['MERCHANT_ADMIN'] });
    expect(screen.getByText(/Aucun commerçant n'est rattaché/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('en anglais, et aucun attribut style rendu', async () => {
    get.mockResolvedValue(page([event(EV1, 'Gorée Nights')]));
    const { container } = renderWithShell(<MerchantEventsScreen />, { profile, locale: 'en' });
    expect(await screen.findByText('Gorée Nights')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My events' })).toBeInTheDocument();
    expect(container.querySelector('[style]')).toBeNull();
  });
});

describe('Tableau de bord (MCH-01)', () => {
  it('chiffres, annulées à part, indication de plafond absente hors plafond', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listMerchantEvents') return page([event(EV1, 'Nuits de Gorée')]);
      if (op === 'listEventSales') {
        return page([sale(1, 1000), sale(2, 500), sale(3, 700, 'REVERSED')]);
      }
      return page([]);
    });
    const { container } = renderWithShell(<MerchantDashboard eventId={EV1} />, { profile });
    expect(await screen.findByText('Nombre de ventes valides')).toBeInTheDocument();
    const figures = container.querySelectorAll('dl > div');
    const byLabel = (l: string) =>
      Array.from(figures)
        .find((f) => f.querySelector('dt')?.textContent === l)
        ?.querySelector('dd')?.textContent;
    expect(byLabel('Nombre de ventes valides')).toBe('2');
    expect(byLabel('Ventes annulées')).toBe('1');
    expect(byLabel('Ventes valides')).toMatch(/1\s?500/);
    expect(screen.queryByText(/premières ventes ont été lues/)).toBeNull();
    expect(screen.getByText(/Chiffres indicatifs/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listEventSales',
      expect.objectContaining({ event_id: EV1, merchant_id: MERCHANT }),
    );
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('plafond atteint : le dit', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listMerchantEvents') return page([event(EV1, 'Nuits de Gorée')]);
      return page([sale(1, 100)], true);
    });
    renderWithShell(<MerchantDashboard eventId={EV1} />, { profile });
    expect(await screen.findByText(/Seules les 500 premières ventes/)).toBeInTheDocument();
  });

  it('404 : événement introuvable', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listMerchantEvents') return page([]);
      throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
    });
    renderWithShell(<MerchantDashboard eventId={EV2} />, { profile });
    expect(await screen.findByText(/Événement introuvable/)).toBeInTheDocument();
  });
});

describe('Relevé (MCH-07)', () => {
  it('lit le relevé du commerçant de l’espace pour l’événement', async () => {
    get.mockImplementation(async (op: string) => {
      if (op === 'listMerchantEvents') return page([event(EV1, 'Nuits de Gorée')]);
      return {
        party_kind: 'MERCHANT',
        party_id: MERCHANT,
        event_id: EV1,
        currency: 'XOF',
        closing_balance: 4200,
        data: [
          {
            transaction_id: 'cccccccc-0000-4000-8000-000000000001',
            occurred_at: '2026-12-10T12:30:00Z',
            type: 'PURCHASE',
            label: 'Vente buvette',
            amount: 4200,
          },
        ],
        has_more: false,
        next_cursor: null,
      };
    });
    renderWithShell(<MerchantStatement eventId={EV1} />, { profile });
    expect(await screen.findByText('Vente buvette')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'getPartyStatement',
      expect.objectContaining({
        operator_id: DEMO_OPERATOR_ID,
        event_id: EV1,
        party_kind: 'MERCHANT',
        party_id: MERCHANT,
      }),
    );
    expect(screen.getByRole('button', { name: 'Exporter en CSV' })).toBeInTheDocument();
  });
});

describe('Sélecteur d’événement du commerçant', () => {
  it('liste ses événements, jamais getEvent', async () => {
    navigationSpies.pathname = `/fr/events/${EV1}`;
    get.mockImplementation(async (op: string) => {
      if (op === 'listMerchantEvents') {
        return page([event(EV1, 'Nuits de Gorée'), event(EV2, 'Marché de nuit')]);
      }
      return page([]);
    });
    renderWithShell(<Shell>x</Shell>, { profile });
    const select = await screen.findByLabelText('Choisir un événement');
    await waitFor(() => expect(within(select).getByText('Marché de nuit')).toBeInTheDocument());
    expect(get.mock.calls.filter(([op]) => op === 'getEvent')).toHaveLength(0);
    expect(get.mock.calls.filter(([op]) => op === 'listEvents')).toHaveLength(0);
  });
});

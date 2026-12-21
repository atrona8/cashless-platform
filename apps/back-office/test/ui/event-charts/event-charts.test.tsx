jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { TextEncoder } from 'node:util';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { tickStep } from '@/features/event-charts/bars';
import { EventChartsScreen } from '@/features/event-charts/event-charts-screen';
import { distinctLabels } from '@/components/ui/combobox';
import { renderWithShell } from '../support/render';

// Absent de jsdom ; le classeur Excel en a besoin.
Object.assign(globalThis, { TextEncoder });
const get = bffGet as jest.Mock;
const EV = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const M1 = 'bbbbbbbb-1111-4111-8111-aaaaaaaaaaaa';
const M2 = 'cccccccc-1111-4111-8111-aaaaaaaaaaaa';
const head = {
  event_id: EV,
  currency: 'XOF',
  timezone: 'Africa/Dakar',
  generated_at: '2026-06-02T10:00:00Z',
  period: 'EVENT',
  from: null,
  to: null,
};
const bucket = (day: number, count: number, amount: number, topups: number | null) => ({
  start: `2026-06-0${day}T00:00`,
  sales_count: count,
  sales_amount: amount,
  reversed_count: 0,
  topups_count: topups === null ? null : 1,
  topups_amount: topups,
});
const activity = (merchant = false) => ({
  ...head,
  granularity: 'DAY',
  sales: { count: 5, amount: 12500, average_amount: 2500, reversed_count: 1, reversed_amount: 700 },
  topups: merchant ? null : { count: 2, amount: 20000 },
  buckets: [
    bucket(1, 2, 4500, merchant ? null : 15000),
    bucket(2, 3, 8000, merchant ? null : 5000),
  ],
  hours_of_day: Array.from({ length: 24 }, (_, hour) => ({
    hour,
    sales_count: hour === 21 ? 5 : 0,
    sales_amount: hour === 21 ? 12500 : 0,
  })),
});
const rankings = {
  ...head,
  merchants_total: 60,
  merchants: [
    { merchant_id: M1, name: 'Chez Awa', sales_count: 3, sales_amount: 9000 },
    { merchant_id: M2, name: 'Bar du Lac', sales_count: 2, sales_amount: 3500 },
  ],
  points_of_sale_total: 1,
  points_of_sale: [
    {
      pos_id: M1,
      name: 'Bar nord',
      merchant_name: 'Chez Awa',
      sales_count: 5,
      sales_amount: 12500,
    },
  ],
  items_total: 1,
  items: [
    {
      label_fr: 'Bissap',
      label_en: 'Hibiscus',
      merchant_name: 'Chez Awa',
      quantity: 4,
      sales_amount: 2000,
    },
  ],
  sales_without_items: { count: 1, amount: 3500 },
};
const topups = {
  ...head,
  methods: [{ method: 'WAVE', count: 2, amount: 20000 }],
  online_attempts: [
    { method: 'WAVE', succeeded: 2, failed: 1, expired: 0, cancelled: 0, pending: 0 },
  ],
  failure_reasons: [{ reason: 'PSP_FAILED', count: 1 }],
};
const field = {
  ...head,
  uv: { sold: 20000, offered: 1000, spent: 12500, other: -500, remaining: 8000 },
  media: [{ status: 'ACTIVE', count: 12 }],
  devices: { online: 3, offline: 1, inactive: 0 },
  sales_by_source: [
    { source: 'ONLINE', count: 4, amount: 10000 },
    { source: 'OFFLINE_SYNC', count: 1, amount: 2500 },
    { source: 'EDGE_SYNC', count: 0, amount: 0 },
  ],
  anomalies: [{ kind: 'CLOCK_SKEW', open: 1, resolved: 0 }],
};

const reads = (over: Record<string, unknown> = {}, merchant = false) =>
  get.mockImplementation(async (op: string) => {
    const all: Record<string, unknown> = {
      getEvent: { event_id: EV, name: 'Festival du Lac', timezone: 'Africa/Dakar' },
      getEventActivityChart: activity(merchant),
      getEventRankingsChart: rankings,
      getEventTopupsChart: topups,
      getEventFieldChart: field,
      ...over,
    };
    if (all[op] instanceof Error) throw all[op];
    return all[op] ?? {};
  });
const ops = () => new Set(get.mock.calls.map((c) => c[0]));
const last = (op: string) => get.mock.calls.filter((c) => c[0] === op).at(-1)?.[1];

beforeEach(() => get.mockReset());

describe('graphes d’un événement', () => {
  it('organisateur : les quatre parties, valeurs de l’API, aucun attribut style', async () => {
    reads();
    const { container } = renderWithShell(<EventChartsScreen eventId={EV} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    expect(await screen.findByRole('heading', { name: 'Graphes · Festival du Lac' })).toBeVisible();
    for (const part of [
      'Ventes et recharges dans le temps',
      'Classements',
      'Recharges par moyen de paiement',
      'Terrain et soldes',
    ])
      expect(await screen.findByRole('region', { name: part })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /^Ventes : 5, pour 12.500.UV$/ })).toBeVisible();
    expect(screen.getAllByText('21 h').length).toBeGreaterThan(0);
    expect(await screen.findByText(/Les 2 premiers sur 60/)).toBeInTheDocument();
    expect((await screen.findAllByText('Refusé par le prestataire de paiement')).length).toBe(2);
    expect((await screen.findAllByText("Décalage d'horloge")).length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('commerçant : ses ventes et classements ; ni recharges, ni terrain, aucune lecture interdite', async () => {
    reads({}, true);
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['MERCHANT_ADMIN'] });
    await screen.findByRole('img', { name: /^Ventes : 5/ });
    expect(ops()).toEqual(new Set(['getEventActivityChart', 'getEventRankingsChart']));
    expect(screen.queryByText('Recharges')).toBeNull();
    expect(screen.getByRole('link', { name: 'Retour à l’événement' })).toHaveAttribute(
      'href',
      `/fr/merchant/events/${EV}`,
    );
  });

  it('superviseur : accès refusé, aucune lecture', () => {
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['SUPERVISOR'] });
    expect(screen.getByText(/pas accès/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('404 sur recharges et terrain (organisateur ailleurs) : parties masquées, le reste affiché', async () => {
    const gone = new ApiFailure({ status: 404, code: 'NOT_FOUND' });
    reads({ getEventTopupsChart: gone, getEventFieldChart: gone });
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByRole('img', { name: /^Ventes : 5/ });
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Terrain et soldes' })).toBeNull(),
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('période : aujourd’hui, puis dates au choix envoyées à toutes les lectures ; ordre inversé refusé', async () => {
    reads();
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(await screen.findByRole('button', { name: 'Aujourd’hui' }));
    await waitFor(() =>
      expect(last('getEventFieldChart')).toEqual({ event_id: EV, period: 'TODAY' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dates au choix' }));
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-06-03' } });
    fireEvent.change(screen.getByLabelText('Au'), { target: { value: '2026-06-01' } });
    expect(screen.getByText('La fin précède le début.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Appliquer' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Au'), { target: { value: '2026-06-04' } });
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    const dates = { event_id: EV, period: 'DATES', from: '2026-06-03', to: '2026-06-04' };
    await waitFor(() => expect(last('getEventTopupsChart')).toEqual(dates));
    expect(last('getEventActivityChart')).toEqual(expect.objectContaining(dates));
  });

  it('filtre par commerçant : son identifiant part à l’API, son nom à l’écran', async () => {
    reads();
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(await screen.findByRole('combobox', { name: 'Commerçant' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Chez Awa' }));
    await waitFor(() =>
      expect(last('getEventActivityChart')).toEqual(expect.objectContaining({ merchant_id: M1 })),
    );
  });

  it('export CSV : exactement les lignes du tableau de la carte', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = jest.fn((b: Blob) => (blobs.push(b), 'blob:x'));
    URL.revokeObjectURL = jest.fn();
    reads();
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(
      await screen.findByRole('button', { name: 'Exporter en CSV : Commerçants' }),
    );
    const text = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsText(blobs[0]!);
    });
    expect(
      text
        .replace(/^\uFEFF/, '')
        .trim()
        .split('\r\n'),
    ).toEqual(['Commerçant;Nombre de ventes;Montant (UV)', 'Chez Awa;3;9000', 'Bar du Lac;2;3500']);
    await userEvent.click(screen.getByRole('button', { name: 'Exporter en Excel : Commerçants' }));
    expect(blobs[1]!.type).toContain('spreadsheetml');
  });

  it('changement de période : anciens chiffres grisés et exports désactivés, puis fichier nommé par sa période', async () => {
    URL.createObjectURL = jest.fn(() => 'blob:x');
    URL.revokeObjectURL = jest.fn();
    const names: string[] = [];
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    let release: (v: unknown) => void = () => undefined;
    reads();
    const base = get.getMockImplementation()!;
    get.mockImplementation(async (op: string, params: { period?: string }) =>
      op === 'getEventRankingsChart' && params.period === 'TODAY'
        ? new Promise((resolve) => (release = () => resolve(rankings)))
        : base(op, params),
    );
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['ORGANIZER_ADMIN'] });
    const csv = await screen.findByRole('button', { name: 'Exporter en CSV : Commerçants' });
    await userEvent.click(csv);
    expect(names.at(-1)).toBe('classement-commercants-evenement.csv');
    await userEvent.click(screen.getByRole('button', { name: 'Aujourd’hui' }));
    await waitFor(() => expect(csv).toBeDisabled());
    expect(csv.closest('fieldset')).toHaveAttribute('aria-busy', 'true');
    release(undefined);
    await waitFor(() => expect(csv).toBeEnabled());
    await userEvent.click(csv);
    expect(names.at(-1)).toBe('classement-commercants-aujourd-hui.csv');
    click.mockRestore();
  });

  it('période sans donnée : message, ni dessin ni export', async () => {
    const none = activity();
    reads({
      getEventActivityChart: {
        ...none,
        sales: { count: 0, amount: 0, average_amount: null, reversed_count: 0, reversed_amount: 0 },
        topups: { count: 0, amount: 0 },
        buckets: [],
        hours_of_day: none.hours_of_day.map((h) => ({ ...h, sales_count: 0, sales_amount: 0 })),
      },
    });
    renderWithShell(<EventChartsScreen eventId={EV} />, { roles: ['ORGANIZER_ADMIN'] });
    const part = await screen.findByRole('region', { name: 'Ventes et recharges dans le temps' });
    expect(await within(part).findAllByText('Aucune donnée sur cette période.')).toHaveLength(3);
    expect(within(part).queryByRole('img')).toBeNull();
    expect(within(part).queryByRole('button', { name: /Exporter/ })).toBeNull();
  });
});

it.each([
  [0, 1],
  [4, 1],
  [9, 5],
  [12500, 5000],
  [80000, 20000],
])('graduation pour %s : %s', (max, step) => expect(tickStep(max)).toBe(step));

it('homonymes seulement : les 8 premiers caractères les distinguent', () => {
  const option = (value: string, label: string) => ({ value, label });
  expect(
    distinctLabels([option(M1, 'Bar'), option(M2, 'Bar'), option(EV, 'Café')]).map((o) => o.label),
  ).toEqual(['Bar · bbbbbbbb', 'Bar · cccccccc', 'Café']);
});

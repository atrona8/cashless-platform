jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import {
  boundedCount,
  boundedItems,
  formatBounded,
  useBoundedCount,
} from '@/lib/api/bounded-count';
import { translate } from '@/lib/i18n';
import commonFr from '@/i18n/common.fr.json';
import commonEn from '@/i18n/common.en.json';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
beforeEach(() => mockGet.mockReset());

/** `total` éléments servis par pages de 50, curseur `p<n>`. */
function serve(total: number) {
  mockGet.mockImplementation(async (_op: string, params: { cursor?: string; limit: number }) => {
    const from = params.cursor ? Number(params.cursor.slice(1)) : 0;
    const to = Math.min(from + params.limit, total);
    return {
      data: Array.from({ length: to - from }, (_, i) => ({ n: from + i })),
      next_cursor: to < total ? `p${to}` : null,
      has_more: to < total,
    };
  });
}

describe('boundedCount', () => {
  it('compte 120 éléments en 3 pages, sans plafond', async () => {
    serve(120);
    await expect(boundedCount('listEvents', { a: 'b' })).resolves.toEqual({
      count: 120,
      capped: false,
    });
    expect(mockGet).toHaveBeenCalledTimes(3);
    expect(mockGet).toHaveBeenLastCalledWith('listEvents', { a: 'b', limit: 50, cursor: 'p100' });
  });

  it('lit exactement 10 pages quand il y en a plus, et signale le plafond', async () => {
    serve(550);
    await expect(boundedCount('listEvents', {})).resolves.toEqual({ count: 500, capped: true });
    expect(mockGet).toHaveBeenCalledTimes(10);
  });

  it("n'est pas plafonné quand la dixième page est la dernière", async () => {
    serve(500);
    await expect(boundedCount('listEvents', {})).resolves.toEqual({ count: 500, capped: false });
    expect(mockGet).toHaveBeenCalledTimes(10);
  });

  it('rejette si une page échoue (pas de chiffre partiel)', async () => {
    mockGet
      .mockResolvedValueOnce({ data: [{}], next_cursor: 'p1', has_more: true })
      .mockRejectedValueOnce(new Error('boom'));
    await expect(boundedCount('listEvents', {})).rejects.toThrow('boom');
  });

  it('boundedItems rend les éléments', async () => {
    serve(60);
    const r = await boundedItems<{ n: number }>('listEvents', {});
    expect(r.items).toHaveLength(60);
    expect(r.items[59]).toEqual({ n: 59 });
  });
});

describe('formatBounded', () => {
  const tFr = (k: string, v?: Record<string, string | number>) =>
    translate({ fr: commonFr, en: commonEn }, 'fr', k, v);
  const tEn = (k: string, v?: Record<string, string | number>) =>
    translate({ fr: commonFr, en: commonEn }, 'en', k, v);
  it('affiche « ou plus » seulement si plafonné', () => {
    expect(formatBounded({ count: 500, capped: true }, tFr)).toBe('500 ou plus');
    expect(formatBounded({ count: 500, capped: true }, tEn)).toBe('500 or more');
    expect(formatBounded({ count: 12, capped: false }, tFr)).toBe('12');
  });
});

describe('useBoundedCount', () => {
  function Probe() {
    const q = useBoundedCount('listEvents', {});
    return <p>{q.data ? `n=${q.data.count}` : 'attente'}</p>;
  }
  it('expose le comptage', async () => {
    serve(75);
    renderWithShell(<Probe />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('n=75')).toBeInTheDocument();
  });
});

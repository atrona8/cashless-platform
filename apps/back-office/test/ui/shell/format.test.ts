import { formatDateTime, formatMoney, formatUv } from '@/lib/format';

const flat = (s: string) => s.replace(/\s/g, ' ');

describe('formats', () => {
  it('XOF : 1500 → « 1 500 FCFA » (fr) et « 1,500 FCFA » (en)', () => {
    expect(flat(formatMoney(1500, 'XOF', 'fr'))).toBe('1 500 FCFA');
    expect(flat(formatMoney(1500, 'XOF', 'en'))).toBe('1,500 FCFA');
  });

  it('UV', () => {
    expect(flat(formatUv(1500, 'fr'))).toBe('1 500 UV');
    expect(flat(formatUv(0, 'en'))).toBe('0 UV');
  });

  it('devise à deux décimales : unités mineures divisées par 100', () => {
    expect(flat(formatMoney(12345, 'EUR', 'en'))).toContain('123.45');
  });

  it('espace insécable entre le nombre et FCFA', () => {
    expect(formatMoney(1500, 'XOF', 'fr')).toContain(' FCFA');
  });

  it('23:30 UTC le 03/12 : 03/12 à Dakar, 04/12 à Paris', () => {
    const iso = '2026-12-03T23:30:00Z';
    expect(formatDateTime(iso, 'Africa/Dakar', 'fr')).toContain('03/12/2026');
    expect(formatDateTime(iso, 'Europe/Paris', 'fr')).toContain('04/12/2026');
  });

  it('sans fuseau : celui du navigateur, avec son nom affiché', () => {
    expect(formatDateTime('2026-12-03T12:00:00Z', undefined, 'en')).toMatch(/[A-Z]{2,}|GMT|UTC/);
  });
});

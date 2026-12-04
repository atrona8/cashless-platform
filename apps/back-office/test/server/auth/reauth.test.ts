import { REAUTH_MAX_AGE_SECONDS, isRecentAuth } from '@/server/auth/reauth';

const NOW = 1_800_000_000_000;

describe('authentification récente', () => {
  it('la durée vaut 300 s', () => {
    expect(REAUTH_MAX_AGE_SECONDS).toBe(300);
  });

  it('récente : 0 à 300 s', () => {
    expect(isRecentAuth(NOW, NOW)).toBe(true);
    expect(isRecentAuth(NOW - 300_000, NOW)).toBe(true);
  });

  it('ancienne : 301 s refusé', () => {
    expect(isRecentAuth(NOW - 301_000, NOW)).toBe(false);
  });

  it("futur : toléré jusqu'à 60 s, refusé au-delà", () => {
    expect(isRecentAuth(NOW + 60_000, NOW)).toBe(true);
    expect(isRecentAuth(NOW + 61_000, NOW)).toBe(false);
  });

  it('absent ou non numérique : jamais accepté', () => {
    expect(isRecentAuth(undefined, NOW)).toBe(false);
    expect(isRecentAuth(Number.NaN, NOW)).toBe(false);
    expect(isRecentAuth(Number.POSITIVE_INFINITY, NOW)).toBe(false);
    expect(isRecentAuth('1' as unknown as number, NOW)).toBe(false);
  });
});

import { checkWrite } from '@/server/bff/write-guard';

const NOW = 1_800_000_000_000;

describe('garde des écritures (checkWrite)', () => {
  it('299 s : acceptée ; 300 s : acceptée ; 301 s : REAUTH_REQUIRED', () => {
    expect(checkWrite({ authTime: NOW - 299_000 }, NOW)).toEqual({ ok: true });
    expect(checkWrite({ authTime: NOW - 300_000 }, NOW)).toEqual({ ok: true });
    expect(checkWrite({ authTime: NOW - 301_000 }, NOW)).toEqual({
      ok: false,
      code: 'REAUTH_REQUIRED',
    });
  });

  it('auth_time absent, non numérique ou dans le futur lointain : refus, jamais acceptation', () => {
    for (const authTime of [undefined, Number.NaN, Number.POSITIVE_INFINITY, NOW + 120_000]) {
      expect(checkWrite({ authTime: authTime as number }, NOW)).toEqual({
        ok: false,
        code: 'REAUTH_REQUIRED',
      });
    }
  });
});

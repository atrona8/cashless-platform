// Garde de réauthentification récente (WP05, décision du porteur du 07/12/2026) : `auth_time` du jeton vérifié,
// 300 s en arrière, 60 s en avant ; l'absence n'est jamais une acceptation.
import type { ExecutionContext } from '@nestjs/common';
import { ProblemException } from '../../../src/errors/problem';
import { isRecentAuthTime, RecentAuthGuard } from '../../../src/identity/recent-auth.guard';

const NOW_MS = Date.UTC(2026, 11, 7, 12, 0, 0);
const NOW_S = NOW_MS / 1000;

describe('isRecentAuthTime', () => {
  it.each([
    ['maintenant', NOW_S, true],
    ['il y a 299 s', NOW_S - 299, true],
    ['il y a 300 s (borne)', NOW_S - 300, true],
    ['il y a 301 s', NOW_S - 301, false],
    ['dans 30 s (horloges)', NOW_S + 30, true],
    ['dans 60 s (borne)', NOW_S + 60, true],
    ['dans 61 s', NOW_S + 61, false],
    ['dans 1 jour', NOW_S + 86_400, false],
    ['absent', undefined, false],
    ['null', null, false],
    ['texte numérique', String(NOW_S), false],
    ['NaN', Number.NaN, false],
    ['Infinity', Number.POSITIVE_INFINITY, false],
    ['-Infinity', Number.NEGATIVE_INFINITY, false],
    ['objet', {}, false],
    ['booléen', true, false],
  ])('%s : %s', (_name, value, expected) => {
    expect(isRecentAuthTime(value, NOW_MS)).toBe(expected);
  });
});

describe('RecentAuthGuard', () => {
  const contextOf = (principal: object | undefined): ExecutionContext =>
    ({
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => ({ principal }) }),
    }) as unknown as ExecutionContext;
  const guard = new RecentAuthGuard();

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW_MS);
  });
  afterEach(() => jest.useRealTimers());

  const refusal = (principal: object | undefined) => {
    try {
      guard.canActivate(contextOf(principal));
    } catch (e) {
      return e as ProblemException;
    }
    return null;
  };

  it('récent : passe', () => {
    expect(guard.canActivate(contextOf({ authTime: NOW_S - 10 }))).toBe(true);
  });

  it.each([
    ['sans auth_time', {}],
    ['auth_time non numérique', { authTime: 'maintenant' }],
    ['trop vieux', { authTime: NOW_S - 301 }],
    ['dans le futur', { authTime: NOW_S + 61 }],
  ])('%s : 401 REAUTH_REQUIRED', (_name, principal) => {
    const error = refusal(principal);
    expect(error).toBeInstanceOf(ProblemException);
    expect(error!.code).toBe('REAUTH_REQUIRED');
    expect(error!.status).toBe(401);
  });

  it('sans personne authentifiée : 401 UNAUTHENTICATED (jamais une acceptation)', () => {
    const error = refusal(undefined);
    expect(error).toBeInstanceOf(ProblemException);
    expect(error!.status).toBe(401);
  });
});

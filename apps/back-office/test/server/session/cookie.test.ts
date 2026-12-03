import {
  LOGIN_COOKIE,
  SESSION_COOKIE,
  clearedCookieOptions,
  loginCookieOptions,
  sessionCookieOptions,
} from '@/server/session/cookie';

describe('cookies', () => {
  it('noms __Host-', () => {
    expect(SESSION_COOKIE).toBe('__Host-bo_sid');
    expect(LOGIN_COOKIE).toBe('__Host-bo_login');
  });

  it('options de session exactes : HttpOnly, Secure, Lax, Path=/, sans Domain ni maxAge', () => {
    expect(sessionCookieOptions()).toStrictEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });
  });

  it('connexion en cours : 600 s ; effacement : maxAge 0, mêmes attributs', () => {
    expect(loginCookieOptions()).toStrictEqual({ ...sessionCookieOptions(), maxAge: 600 });
    expect(clearedCookieOptions()).toStrictEqual({ ...sessionCookieOptions(), maxAge: 0 });
  });
});

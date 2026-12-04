import { cookies } from 'next/headers';

jest.mock('next/headers', () => ({ cookies: jest.fn() }));

import { hasSession } from '@/server/auth/require-session';
import { resetBoConfigForTests } from '@/server/config';
import { SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const setCookie = (value?: string) =>
  (cookies as jest.Mock).mockResolvedValue({
    get: (n: string) => (n === SESSION_COOKIE && value ? { value } : undefined),
  });

beforeEach(() => {
  Object.assign(process.env, {
    BO_ENV: 'development',
    BO_PUBLIC_URL: 'http://localhost:3100',
    BO_API_BASE_URL: 'http://localhost:3000/v1',
    BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
    BO_OIDC_CLIENT_ID: 'c',
    BO_OIDC_CLIENT_SECRET: 's',
  });
  resetBoConfigForTests();
  globalThis.__boSessions = new Map();
});

describe('hasSession', () => {
  it('vrai avec un cookie connu, faux sans cookie ou avec un cookie inconnu', async () => {
    const s = await getSessionStore().create({
      accessToken: 'a',
      accessTokenExpiresAt: 0,
      subject: 'x',
      authTime: 0,
    });
    setCookie(s.id);
    expect(await hasSession()).toBe(true);
    setCookie('inconnu');
    expect(await hasSession()).toBe(false);
    setCookie(undefined);
    expect(await hasSession()).toBe(false);
  });
});

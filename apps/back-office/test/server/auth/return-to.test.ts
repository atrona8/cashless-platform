import { safeReturnTo } from '@/server/auth/return-to';

describe('safeReturnTo', () => {
  it.each([
    '//evil.com',
    '/\\evil.com',
    'https://evil.com',
    'javascript:alert(1)',
    '/%2F%2Fevil.com',
    '/%5Cevil.com',
    '/fr\r\nSet-Cookie: x=1',
    '/fr\tx',
    'fr/events',
    '',
    '/auth/callback',
    '/auth/logout',
    '/api/bff/getEvent',
    '/%61uth/callback',
    '/x/../auth/callback',
    '/fr/login',
    '/fr/login?returnTo=/fr',
    '/' + 'a'.repeat(512),
  ])('refuse %j', (value) => {
    expect(safeReturnTo(value, 'fr')).toBe('/fr');
  });

  it('refuse null et utilise la langue', () => {
    expect(safeReturnTo(null, 'en')).toBe('/en');
  });

  it.each(['/fr/events?x=1', '/en/events/abc/sales', '/fr', '/fr/events#top'])(
    'accepte %s',
    (v) => {
      expect(safeReturnTo(v, 'fr')).toBe(v);
    },
  );
});

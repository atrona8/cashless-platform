import { safeReturnTo, withLoginLocale } from '@/server/auth/return-to';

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

describe('withLoginLocale (langue choisie sur la page de connexion)', () => {
  it.each([
    ['/fr/events', 'pt', '/pt/events'],
    ['/fr', 'es', '/es'],
    ['/en/platform/royalty?tab=due', 'IT', '/it/platform/royalty?tab=due'],
    ['/fr/events', 'pt-BR', '/pt/events'],
    ['/fr/events', 'pt_PT', '/pt/events'],
  ])('%s + %s → %s', (path, claim, expected) => {
    expect(withLoginLocale(path, claim)).toBe(expected);
  });

  it.each([undefined, null, 42, '', 'de', 'zz-evil', '../x', '/evil.com'])(
    'claim absent ou hors liste (%p) : chemin inchangé',
    (claim) => {
      expect(withLoginLocale('/fr/events', claim)).toBe('/fr/events');
    },
  );

  it('chemin sans préfixe de langue : inchangé', () => {
    expect(withLoginLocale('/no-prefix', 'pt')).toBe('/no-prefix');
  });

  it('ne touche que le préfixe : un segment de langue plus loin reste', () => {
    expect(withLoginLocale('/fr/fr/x', 'en')).toBe('/en/fr/x');
  });
});

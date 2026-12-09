import { NextRequest } from 'next/server';
import { GET as reauthDone } from '@/app/auth/reauth/done/route';
import { SERVER_STRINGS, serverLocale } from '@/i18n/server-strings';
import { LOCALES } from '@/lib/i18n/locales';

describe('chaînes serveur dans les cinq langues', () => {
  it.each([...LOCALES])('%s : toutes les chaînes sont renseignées', (l) => {
    const s = SERVER_STRINGS[l];
    expect(s.documentTitle.length).toBeGreaterThan(0);
    expect(s.reauthDone.length).toBeGreaterThan(0);
    expect(s.reauthRequiredTitle.length).toBeGreaterThan(0);
    for (const status of [400, 401, 403, 404, 502] as const) {
      expect(s.relayTitles[status].length).toBeGreaterThan(0);
    }
  });

  it('les langues ne partagent pas le titre du relais du français (hors noms identiques)', () => {
    expect(SERVER_STRINGS.en.relayTitles[404]).not.toBe(SERVER_STRINGS.fr.relayTitles[404]);
    expect(SERVER_STRINGS.es.relayTitles[404]).not.toBe(SERVER_STRINGS.fr.relayTitles[404]);
    expect(SERVER_STRINGS.it.relayTitles[404]).not.toBe(SERVER_STRINGS.fr.relayTitles[404]);
    expect(SERVER_STRINGS.pt.relayTitles[404]).not.toBe(SERVER_STRINGS.fr.relayTitles[404]);
  });

  it('serverLocale : chemin d’abord, puis Accept-Language, puis français', () => {
    expect(serverLocale('/es/events', 'en')).toBe('es');
    expect(serverLocale(null, 'pt-PT,pt;q=0.9')).toBe('pt');
    expect(serverLocale('/events', null)).toBe('fr');
    expect(serverLocale(null, 'ja')).toBe('fr');
  });

  it('page de fin de réauthentification : lang et texte selon l’en-tête', async () => {
    Object.assign(process.env, {
      BO_ENV: 'development',
      BO_PUBLIC_URL: 'http://localhost:3100',
      BO_API_BASE_URL: 'http://localhost:3000/v1',
      BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
      BO_OIDC_CLIENT_ID: 'cashless-back-office',
      BO_OIDC_CLIENT_SECRET: 'secret-demo-back-office-publique-2026',
    });
    const html = await reauthDone(
      new NextRequest('http://localhost/auth/reauth/done', {
        headers: { 'accept-language': 'it-IT,it;q=0.9' },
      }),
    ).text();
    expect(html).toContain('<html lang="it">');
    expect(html).toContain(SERVER_STRINGS.it.reauthDone);
    expect(html).not.toContain('Authentification confirmée');
  });
});

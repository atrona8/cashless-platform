import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { htmlPage, idpUnavailablePage, logoutRelayPage } from '@/server/auth/pages';

// Pages rendues par les routes /auth/** : la CSP refuse les styles en ligne, la feuille vient de public/.
describe("pages d'authentification", () => {
  const pages = {
    erreur: htmlPage(400, 'Échec <b>', 'Failed', '/fr/login'),
    'serveur injoignable': idpUnavailablePage('/fr/login'),
    'relais de déconnexion': logoutRelayPage(new URL('http://localhost:8180/logout?client_id=x')),
  };

  it.each(Object.entries(pages))(
    '%s : feuille servie, aucun style en ligne ni script',
    async (_n, res) => {
      const html = await res.text();
      expect(html).toContain('<link rel="stylesheet" href="/auth-pages.css">');
      expect(html).not.toMatch(/style=|<style|<script/i);
      expect(res.headers.get('cache-control')).toBe('no-store');
    },
  );

  it('texte échappé', async () => {
    expect(await htmlPage(400, 'Échec <b>', 'Failed', '/fr/login').text()).toContain(
      'Échec &lt;b&gt;',
    );
  });

  it('la feuille existe et ne charge aucune ressource externe', () => {
    const css = readFileSync(join(__dirname, '../../../public/auth-pages.css'), 'utf8');
    expect(css).not.toMatch(/url\(|@import|https?:/);
  });
});

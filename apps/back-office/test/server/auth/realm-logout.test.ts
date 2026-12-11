// Constat du porteur du 10/12/2026 : « je n'arrive pas à me déconnecter ». Keycloak refusait l'adresse de retour
// (`/<langue>/login`, construite par src/app/auth/logout/route.ts) : « L'URI de redirection est invalide », la session
// Keycloak restait ouverte et la connexion suivante était automatique. Le royaume de démonstration doit autoriser
// l'adresse de retour de chaque langue du back-office.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES } from '@/lib/i18n/locales';

const REALM = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  '..',
  'tools',
  'keycloak',
  'realm-cashless.json',
);

describe('royaume Keycloak : retour après déconnexion du back-office', () => {
  const realm = JSON.parse(readFileSync(REALM, 'utf8')) as {
    clients: Array<{ clientId: string; attributes?: Record<string, string> }>;
  };
  const client = realm.clients.find((c) => c.clientId === 'cashless-back-office');
  const autorisees = (client?.attributes?.['post.logout.redirect.uris'] ?? '').split('##');

  it.each(LOCALES)('/%s/login est une adresse de retour autorisée', (locale) => {
    expect(autorisees).toContain(`http://localhost:3100/${locale}/login`);
  });

  it('aucun joker : adresses exactes seulement', () => {
    expect(autorisees.filter((u) => u.includes('*'))).toEqual([]);
  });
});

// Copie du royaume de démonstration pour le banc d'audit (hors production, jamais importée ailleurs) :
// port du back-office remplacé, serveur de courrier du banc ajouté. Le fichier du dépôt n'est pas modifié.
// Usage : node prepare-realm.mjs <royaume-source> <royaume-sortie> <port-back-office> <hôte-courrier> <port-courrier>
import { readFileSync, writeFileSync } from 'node:fs';

const [source, sortie, boPort, mailHost, mailPort] = process.argv.slice(2);
if (!source || !sortie || !boPort || !mailHost || !mailPort) {
  console.error(
    'usage : prepare-realm.mjs <source> <sortie> <port-bo> <hôte-courrier> <port-courrier>',
  );
  process.exit(2);
}
const texte = readFileSync(source, 'utf8').replaceAll('localhost:3100', `localhost:${boPort}`);
const realm = JSON.parse(texte);
realm.smtpServer = {
  host: mailHost,
  port: mailPort,
  from: 'invitations@banc-audit.example',
  fromDisplayName: 'Banc audit',
  ssl: 'false',
  starttls: 'false',
  auth: 'false',
};
// Comptes d'amorçage du banc : seule la personne de la plateforme du royaume de démonstration est gardée ;
// les autres comptes sont créés par l'API (invitations) pendant le semis.
realm.users = (realm.users ?? []).filter(
  (u) => u.username === 'plateforme.demo' || u.username?.startsWith('service-account-'),
);
// Client du semis (code d'autorisation sans navigateur : le jeton porte `auth_time`) : obtient un jeton pour appeler l'API comme une personne du banc.
realm.clients.push({
  clientId: 'audit-seed',
  name: 'Banc audit : semis par API (code sans navigateur)',
  enabled: true,
  protocol: 'openid-connect',
  publicClient: true,
  standardFlowEnabled: true,
  directAccessGrantsEnabled: false,
  redirectUris: [`http://localhost:${boPort}/seed-callback`],
  protocolMappers: [
    {
      name: 'audience-cashless-api',
      protocol: 'openid-connect',
      protocolMapper: 'oidc-audience-mapper',
      consentRequired: false,
      config: {
        'included.custom.audience': 'cashless-api',
        'id.token.claim': 'false',
        'access.token.claim': 'true',
      },
    },
  ],
});
writeFileSync(sortie, JSON.stringify(realm, null, 2));

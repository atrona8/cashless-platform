# Revue post-fusion — mission 14 `back-office-web-01M8W82D`

Fusion : squash `6ad347c7` sur `feat/back-office-web` (03/12/2026). Revue du 03/12/2026, lecture du code et des
documents ; aucun fichier modifié hors ce rapport, rien de commité.

## Verdict

**Conforme, avec réserves. Aucun constat bloquant dans le code.** Les contrôles de sécurité demandés sont en place et
couverts par des tests (lecture). Deux réserves majeures de procédure : les tests et le typage n'ont pas pu être
rejoués dans ce checkout (dépendances du back-office non installées), et la dette de sécurité du back-office est
consignée dans `POINTS_OUVERTS.md` mais sans ADR ni report dans `PRD.md` / `PROMPTS-A-ENVOYER.md` (règle 3).

## Exécution demandée

- `npx jest --runInBand` : **non exécutable ici**. Erreur de configuration : `jest-environment-jsdom` introuvable ;
  `node_modules` du checkout ne contient ni `next`, ni `react`, ni `@playwright/test` (le workspace
  `apps/back-office` n'a pas été installé par `npm ci`). La sélection du seul projet `server` échoue de même.
- `npm run typecheck -w @cashless/back-office` : 1013 erreurs, toutes par modules absents (`@playwright/test`,
  types React) ; **sans valeur** tant que les dépendances ne sont pas installées. Non relancé après installation :
  l'installation modifierait le checkout, hors du périmètre demandé.
- `npm audit --omit=dev` : 0 vulnérabilité (à partir du `package-lock.json`).
- Preuve de repli : `acceptance-matrix.json` (verdict `pass`, 14 FR) et la fiche de passation citent trois passages
  Playwright verts le 03/12/2026 sur l'API partagée ; non rejoués par cette revue.
- Action pour le porteur : `npm ci` puis `npx jest --runInBand` et `npm run typecheck -w @cashless/back-office`
  avant la PR.

## Contrôles de sécurité

| Contrôle | Résultat | Preuve |
|---|---|---|
| NFR-001, aucun jeton côté navigateur | Tenu. Cookie = clé de magasin serveur ; aucun `localStorage`, `sessionStorage`, `document.cookie` ni `access_token` hors `src/server` | `no-client-import.test.ts` (aucun `use client` n'importe `@/server/`), `route.test.ts` « jeton absent de la réponse » |
| Liste fermée du relais | 24 opérations, 2 POST ; le tableau de `contracts/bff-operations.md` compte 24 lignes ; opération inconnue ou mauvaise méthode : 404 avant toute session | `operations-contract.test.ts` (« exactement 24, deux POST »), `route.test.ts` |
| `Origin` / `X-Requested-With` | POST refusés sans `Origin` identique ET sans `X-Requested-With: bo` (pas de repli sur `Referer`) ; déconnexion en POST avec `Origin` | `route.test.ts` (3 cas), `flow.test.ts` |
| `returnTo` | Chemin relatif seul ; refuse `//`, `\`, contrôles, variantes encodées, `/auth`, `/api`, `/login` | `return-to.test.ts` |
| Garde de production (règle 2) | `loadBoConfig` refuse en production : http, hôtes de test (loopback, `.test`, IPv4 mappée…), variables `BO_TEST_*`, secret < 32 car., secret de démo ; `instrumentation.ts` arrête le processus ; seeds refusent `NODE_ENV=production` | `config.test.ts` (« règles de production »), `instrumentation.test.ts` |
| Cookie | `__Host-bo_sid`, HttpOnly, Secure, Lax, Path=/, sans Domain | `cookie.test.ts` |
| Contrat `packages/contracts` | **Inchangé par la mission** : `git diff 6ad347c7^ 6ad347c7 -- packages/contracts` est vide. Le diff `main...HEAD` (1551 lignes dans `openapi.yaml`) vient de missions antérieures déjà sur la branche (`b81e66bd` retrait des remboursements, `1e34818f`, `efd691cb`), pas de celle-ci | commande git |
| Dépendances | Versions exactes dans `apps/back-office/package.json` ; overrides racine `cross-spawn 7.1.2` et `postcss 8.5.34` ; audit 0 | `package.json`, `npm audit` |
| Téléphone hors URL et journal | Numéro dans le corps du POST ; le journal du relais est en liste blanche (opération, statut, durée, id, sub) ; le journal d'auth n'écrit ni code, ni state | `route.test.ts` « searchCustomerByPhone : ni numéro, ni jeton, ni corps », `search.test.tsx` |
| Relais | Redirections non suivies, délai 15 s (120 s corps CSV), en-têtes de réponse en liste blanche (pas de `Set-Cookie`), paramètres filtrés, UUID validés | `api-client.ts`, `route.test.ts` |
| Keycloak | Client confidentiel, PKCE S256, flux implicite et mot de passe directs désactivés, redirection unique `http://localhost:3100/auth/callback`, mots de passe de démo en variables | `tools/keycloak/realm-cashless.json` |

## Fidélité spec → code

| Exigence | Verdict | Preuve |
|---|---|---|
| FR-001 connexion / déconnexion | Couvert | `test/server/auth/*`, parcours étapes 1 et 6 |
| FR-002 menus selon rôles | Couvert (rôles tirés de `generated/operation-roles.ts`, non du tableau) | `shell.test.tsx`, `staff.test.tsx`, `operation-roles.test.ts` |
| FR-003 aucun accès | Couvert | `staff.test.tsx`, parcours étape 3 |
| FR-004 session expirée | Couvert | `require-session.test.ts`, `bff-client.test.ts` |
| FR-005 événements | Couvert | `events.test.tsx` |
| FR-006 ventes paginées | Couvert | `sales.test.tsx` |
| FR-007 anomalies | Couvert (409, 422, 403) | `anomalies.test.tsx` |
| FR-008 recherche | Couvert (masqué, hors URL, 429) ; réserve OP-N235 | `search.test.tsx` |
| FR-009 terminaux | Couvert | `devices.test.tsx` |
| FR-010 demandes | Couvert (lecture seule) | `approvals.test.tsx` |
| FR-011 erreurs lisibles | Couvert | `errors.test.ts`, `components.test.tsx` |
| FR-012 deux langues | Couvert | `i18n-keys.test.ts`, `shell.test.tsx` |
| FR-013 montants et dates | Couvert | `format.test.ts` |
| FR-014 finances | Couvert, réserve : solde de clôture non affiché (OP-N234, décision du porteur) | `finance.test.tsx`, `reconciliation-export.test.tsx` |
| NFR-001 | Couvert (voir ci-dessus) | tests serveur ; parcours WP09 |
| NFR-002 serveur seul juge | Partiel : le relais n'accorde aucun droit propre ; le test « au moins une action par profil » est prévu par WP09 (parcours étape 5) mais n'est **pas** dans la matrice | `parcours.spec.ts`, à rejouer |
| NFR-003 réactivité < 2 s | Mesure prévue (`parcours.spec.ts` test 7, journal `NFR-003 mesures`) ; seuil non vérifié par cette revue | à confirmer dans la note de passation |
| NFR-004 textes fr/en | Couvert | `i18n-keys.test.ts` |
| NFR-005 démonstration | Preuve déclarée (3 passages verts) ; non rejouée | matrice, fiche |

Dérive : aucune opération ajoutée au contrat (C-001 tenue) ; aucune écriture hors `classifyAnomaly` (approbation,
terminaux, versements restent hors liste, conforme au second lot).

## Écarts de sécurité ouverts et où ils sont consignés

| Écart | Consigné dans `POINTS_OUVERTS.md` | ADR | Report PRD / PROMPTS | Test de non-élargissement |
|---|---|---|---|---|
| Sessions en mémoire, une instance (OP-N230) | Oui, bloque la prod à plusieurs instances | Non trouvé | Non trouvé | Non |
| Keycloak de démo en mode développement (OP-N231) | Oui, bloque la prod | Non trouvé | Non trouvé | Garde de production testée (secret, https, hôtes) |
| Limites de connexion et de session (OP-N232) : `id_token_hint` dans l'URL de déconnexion, 1000 connexions en cours avec éviction, pas de durée absolue de session, journal de `next dev`, Safari | Oui, qualifié « n'affaiblit aucune règle » | Non trouvé | Non trouvé | Non (plafond testé ? non vérifié) |
| Numéro laissé à l'écran si format invalide (OP-N235) | Oui | Non | Non | Non |
| Trous de données de démo, solde de clôture (OP-N233, OP-N234) | Oui, sans enjeu de sécurité | n/a | n/a | n/a |

Aucun écart **non consigné** détecté : pas de constat bloquant au sens de la règle 4. Le qualificatif « n'affaiblit
aucune règle » d'OP-N232 reste à valider par le porteur (l'absence de durée absolue de session et le déni de service
sur les connexions en cours sont des limites de sécurité, pas seulement d'exploitation).

## Constats

**Bloquant** : aucun.

**Majeur**
1. Preuves non rejouables dans ce checkout (dépendances non installées) ; verdict `pass` de la matrice appuyé sur des
   exécutions de lanes que cette revue n'a pas reproduites. Lancer `npm ci`, jest et typecheck avant la PR.
2. Règle 3 incomplète : aucune entrée `docs/DECISIONS_ADR.md` ni report dans `PRD.md` / `PROMPTS-A-ENVOYER.md` pour
   OP-N230, OP-N231, OP-N232 (la recherche de `back-office-web` / `OP-N23x` y est vide). À créer (un ADR de mission 14
   regroupant les limites), et à rattacher à la mission qui les lève (second lot ou mission 13).
3. `acceptance-matrix.json` ne contient que les 14 FR ; NFR-001 à NFR-005 n'y figurent pas, et les champs `notes`
   gardent le gabarit « TODO: replace with a real… » (NFR-002 et NFR-003 sans preuve consignée).

**Mineur**
4. Aucune `Content-Security-Policy` dans `next.config.ts` (les autres en-têtes sont posés : X-Frame-Options DENY,
   nosniff, Referrer-Policy same-origin). Défense en profondeur contre le XSS à ajouter au second lot.
5. Keycloak : `post.logout.redirect.uris` en `http://localhost:3100/*` (joker, démonstration seulement) à resserrer
   avec OP-N231.
6. OP-N235 : numéro saisi laissé dans le champ si le format est invalide.
7. `DEMO_CLIENT_SECRET` est dupliqué en clair dans `src/server/config.ts` (secret public de démo, refusé en
   production, à tenir identique à `tools/keycloak/.env.example`) : risque de désynchronisation, sans enjeu de
   sécurité.
8. `/login` anonyme crée une connexion en cours sans plafond par adresse (OP-N232).

## Fichiers à faire relire par une personne (l'agent auteur ne vaut pas relecture indépendante)

- `apps/back-office/src/server/config.ts` (garde de production, secrets)
- `apps/back-office/src/server/session/cookie.ts` et `store.ts` (cookie, magasin de sessions)
- `apps/back-office/src/server/auth/` : `oidc.ts`, `access-token.ts`, `return-to.ts`, `pending-login.ts`,
  `require-session.ts`, `log.ts`
- `apps/back-office/src/app/auth/callback/route.ts` et `auth/logout/route.ts`
- `apps/back-office/src/app/api/bff/[operation]/route.ts`, `server/bff/{operations,validate,log}.ts`,
  `server/api-client.ts` (relais, seul point où le jeton part vers l'API)
- `apps/back-office/src/features/search/customer-search.tsx` (numéro en clair dans le corps de la requête) et
  `src/features/finance/csv-download.tsx`
- `tools/keycloak/realm-cashless.json`, `tools/demo-data/seed-staff.ts`, `tools/demo-data/seed-backoffice-demo.ts`
  (comptes de démo, gardes de production)

## Complément de l'orchestrateur (03/12/2026)

Preuves rejouées sur `feat/back-office-web` après `npm ci` : `npx jest --runInBand` (apps/back-office) 30 suites,
315 tests verts ; `npm run typecheck -w @cashless/back-office` sans erreur. Le constat majeur 1 (preuves non
rejouables) est levé. Les constats majeurs 2 (règle 3 pour OP-N230 à N232) et 3 (NFR absents de la matrice) sont
soumis au porteur.

## Suites données le 03/12/2026 (branche `fix/back-office-revue`)

- **Content-Security-Policy** ajoutée (renforcement) : `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`,
  sans restriction des scripts (Next 15 sans nonce) ; épinglée par `test/server/socle/headers.test.ts`.
- **Keycloak de démo** : joker `http://localhost:3100/*` des adresses de fin de session remplacé par
  `/fr/login` et `/en/login` (renforcement), dans `tools/keycloak/realm-cashless.json` et sur l'instance en marche
  (`kcadm.sh`) ; parcours Playwright complet rejoué : 7 tests sur 7, déconnexion comprise.
- **OP-N235** levé (champ du numéro vidé aussi quand le format est invalide, test et mutation).
- **NFR absents de la matrice d'acceptation** (constat majeur 3) : la mission étant close, les preuves sont
  consignées ici plutôt que dans `acceptance-matrix.json` : NFR-001 et NFR-002, `e2e/demo/parcours.spec.ts`
  (étapes 5 et preuves de jetons) et `test/server/auth/flow.test.ts` ; NFR-003, mesures de la note de WP09
  (157 à 303 ms) ; NFR-004, `test/ui/i18n-keys.test.ts` ; NFR-005, parcours joué 4 fois contre l'API partagée.
- Restent ouverts : `/login` anonyme sans plafond par adresse et secret de démo en clair dans `config.ts`
  (mineurs, second lot), écarts nommés ADR-310 à 312.

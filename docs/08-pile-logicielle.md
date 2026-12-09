# Pile logicielle et choix d'implémentation

> **Référence arrêtée le 09/10/2026** (ADR-78). Origine : document « Pile logicielle » du porteur du projet,
> confronté aux sources normatives et au code livré ; le porteur a décidé de **prioriser l'existant** : là où son
> document divergeait de la SPECIFICATION, du contrat `openapi.yaml` ou du code déjà livré, c'est l'existant qui
> est retenu. Les éléments du document sans conflit sont repris tels quels comme cible des missions à venir.
>
> Toute nouvelle dépendance reste soumise à la vérification faite pour `jose` (registre officiel, mainteneur,
> scripts d'installation, ancienneté de la version, intégrité dans le lockfile) et est épinglée à la version exacte.

Légende « Statut » : **en place** (déjà dans le dépôt) · **cible** (à introduire par la mission indiquée) ·
**écarté** (proposé puis écarté par ADR-78, avec la raison).

## 1. Serveur (API centrale et passerelle locale)

| Domaine | Logiciel | Version | Statut | Remarque |
|---|---|---|---|---|
| Runtime | Node.js | 22 LTS (`engines: >=22 <23`) | en place | |
| Runtime | TypeScript | 5.9.3 | en place | le document proposait 5.8 |
| Framework | @nestjs/core, @nestjs/common, @nestjs/platform-express | 11.2.7 | en place | Express ; Fastify écarté (§4) |
| Base de données | PostgreSQL | **17** (minimum) | en place | SPEC §1.2, ADR-55 (`transaction_timeout`) ; le document proposait 16 |
| Base de données | pg (pilote) | 8.23.1 | en place | aucun ORM : fonctions SQL appelées par `TenantTx` (SPEC §2.2) |
| Base de données | pgTAP | — | en place | tests de la base (CI et base locale) |
| Authentification | jose | 6.2.12 | en place | vérification des jetons OIDC (mission 2) ; le document proposait 5 |
| Authentification | argon2 | 0.44.0 | cible (vendeurs, S2 ; mission 5b) | empreinte argon2id du code PIN des vendeurs, avec un secret hors base (`VENDOR_PIN_SECRET`, plus `VENDOR_PIN_IDEMPOTENCY_SECRET` pour le dérivé de l'empreinte d'idempotence, ADR-126). 0.44.0 et non 0.45 (décision du porteur du 22/10/2026) : la 0.45 ne livre plus de binaire macOS Intel (`darwin-x64`), inutilisable sur le poste du porteur avec `ignore-scripts=true` ; aucun correctif de sécurité en 0.45 (journal des versions) |
| Limitation de débit | @nestjs/throttler | 6 | cible | compteurs en mémoire ; stockage partagé à décider avec le déploiement multi-instance |
| Validation | zod | 3.25 | cible (facultatif) | les routes livrées valident explicitement ; à adopter route par route si utile |
| E-mail sortant | nodemailer | 10.6.4 | installée (essai d'envoi du compte SMTP du prestataire, mission 14f, WP05 ; ADR-323, 14f) | version exacte (sans `^`), dans `apps/api/package.json` seulement, MIT-0, aucune dépendance transitive, aucun script `install`/`postinstall`, provenance SLSA (`dist.attestations`), `npm audit --omit=dev` sans avis, types livrés par le paquet (pas de `@types/nodemailer`). Jamais joint à un hôte privé : garde anti-SSRF (`smtp-host-guard.ts`), TLS exigé, aucun journal du paquet. Faux par défaut, réel avec `MAIL_SMTP_REAL=1`, refusé en production tant que `mail.smtp` n'a pas d'essai consigné |
| HTTP sortant | axios | 1 (1.21.1) | installée (PSP, mission 12b-1, review du 27/11/2026, non fusionnée) | version exacte, `--ignore-scripts`, intégrité au lockfile (R-01 de la mission) |
| Observabilité | pino / nestjs-pino | 9.14 / 4 | cible | remplace le journal JSON maison sans changer son contenu (`X-Request-Id`, une ligne par requête) |
| Observabilité | @opentelemetry/sdk-node, auto-instrumentations-node | à fixer à l'introduction | cible | le document ne donnait pas de version exploitable pour la seconde |
| Observabilité | AWS CloudWatch | service managé | cible | |
| Documentation d'API | Swagger UI (CDN) | 5.34.0 | en place (sans dépendance) | page `/docs` hors production seulement, qui affiche `openapi.yaml` tel quel ; Swagger UI chargé depuis le CDN jsDelivr, version épinglée, intégrité SRI ; `@nestjs/swagger` et `swagger-ui-dist` écartés (dépendance à `@scarf/scarf`, script d'installation qui envoie des statistiques) ; ADR-153 |

## 2. Back-office (mission 11, premier lot `back-office-web`)

| Logiciel | Version | Statut | Remarque |
|---|---|---|---|
| Next.js | 15.5.29 | en place | App Router ; `next build` puis `next start` pour la démonstration |
| react / react-dom | 19.1.10 | en place | |
| tailwindcss / @tailwindcss/postcss | 4.3.5 | en place | |
| shadcn/ui | copié dans le projet (pas de paquet npm) | en place | copié, sans Radix (R-06 de la mission) |
| @tanstack/react-query | 5.108.4 | en place | |
| axios | 1.22.0 | en place | client du relais `/api/bff` (`X-Requested-With`) |
| openid-client | 6.9.1 | en place | connexion Keycloak, code d'autorisation avec PKCE (décision `01M8W8BV58D68BYM1B1D5T8HGT`) |
| Jest, Testing Library (`@testing-library/react` 16.3.3, `dom` 10.4.2, `jest-dom` 6.9.1, `user-event` 14.6.14), `jest-environment-jsdom` 30.5.2 | versions de `apps/back-office/package.json` | en place | tests des écrans avec relais simulé (décision `01M8W8C2SEYH7A03GQFFYFYDZF`) |
| Playwright (`@playwright/test`) | 1.65.2 | en place | parcours de démonstration `e2e/demo/` ; sur macOS 13, Chromium de Playwright indisponible : `BO_E2E_CHANNEL=chrome` (Google Chrome du poste) |
| Keycloak (serveur d'identité) | 26.8.2 (`quay.io/keycloak/keycloak`) | en place (démonstration seulement) | mode développement, voir OP-N231 ; décision `01M8W83JNBPVS2Z6M1265C27BT` |
| pg / @types/pg | 8.23.1 / 8.23.1 | en place dans le code de la mission 14b (en cours de fusion, pas encore dans `main`), ADR-317 | pilote PostgreSQL des sessions du back-office (base `cashless_bo`, rôle `cashless_bo_app`) ; versions déjà résolues au verrou par `apps/api`, aucun paquet nouveau téléchargé ; décision du porteur `01M90QNNDJ1AVH3Q8KJVSPC990` ; chiffrement par `node:crypto` (AES-256-GCM), sans dépendance ; versions exactes, égales à `apps/back-office/package.json` et au verrou ; Redis écarté ; `npm audit` relancé au lot qui l'ajoute ; ADR-317 |
| Polices Public Sans et Outfit (OFL), icônes Lucide (ISC) | 7 woff2 et SVG recopiés depuis `docs/maquettes-backoffice-v2/`, aucun paquet npm | en place dans la lane k de la mission 14c (revue terminée le 06/12/2026, non fusionnée) ; aucun paquet ajouté (seul script `gen:screen-map`) | polices par `next/font/local`, icônes en SVG inline avec leur licence ; décision du porteur `01M95Y2VKAFXZQKBKY3ABZKJ2E` ; aucune dépendance ajoutée (C-002) |
| Types de l'API | générés depuis `openapi.yaml` (`packages/contracts`) | en place | |

## 3. App terminal et app festivalier (missions 10 et 12)

| Logiciel | Version | Statut | Remarque |
|---|---|---|---|
| Flutter SDK / Dart SDK | 3.32 / 3.8 | cible | |
| Base locale chiffrée | SQLCipher | cible | une seule couche d'accès à choisir au plan de la mission 12 (`drift` + `sqlcipher_flutter_libs`, ou `sqflite_sqlcipher`) ; pas les deux |
| flutter_secure_storage | 9 | cible | |
| dio | 5 | cible | |
| riverpod | 2 | cible | |
| Types de l'API | générés en Dart depuis `openapi.yaml` | cible | |

## 4. Choix d'implémentation

| Sujet | Règle retenue | Origine |
|---|---|---|
| Style d'API | REST, ressources et champs en snake_case, version dans l'URL (`/v1/`). Nouvelle version majeure annoncée 3 mois à l'avance, ancienne dépréciée sur 6 mois | contrat + document du porteur |
| Format | JSON (`application/json`) ; erreurs en **RFC 9457 `application/problem+json`** avec un `code` stable en SCREAMING_SNAKE_CASE (`ProblemCode`) | contrat (en place) |
| Pagination | **Curseur opaque** : `cursor`, `limit` (≤ 200, défaut 50) ; réponse `data`, `next_cursor`, `has_more` ; pas de total | contrat (en place) |
| Idempotence | `Idempotency-Key` sur toute écriture comptable ou création ; terminaux : `<serial>:<seq>`, qui devient la clé de l'écriture au grand livre ; autres clients : clé libre (UUID conseillé), préfixée par le serveur ; **stockée en base** (`api_idempotency`, 30 jours par défaut, ADR-79), réponse enregistrée dans la même transaction que le travail | contrat + mission 1 (en place) |
| Accès aux données | aucun ORM ; règles métier en fonctions SQL ; `set_config('app.operator_id', …, true)` par transaction (`TenantTx`) | SPEC §2.2 + mission 1 (en place) |
| HTTP | HTTP/2 sur les points d'entrée publics ; HTTP/1.1 accepté pour les rappels internes **et pour les webhooks entrants des PSP** (appels externes) | document du porteur, ajusté |
| TLS | 1.3 préféré, 1.2 minimum ; 1.0 et 1.1 désactivés ; certificats AWS Certificate Manager | document du porteur |
| HSTS | `Strict-Transport-Security: max-age=31536000; includeSubDomains`, posé devant l'application (répartiteur de charge) ; pas de Nginx dans l'architecture | document du porteur, ajusté |
| Limitation de débit | AWS WAF (2000 requêtes / 5 min / IP) devant le répartiteur ; `@nestjs/throttler` par route (ex. 20 paiements initiés / min, 200 lectures / min) ; dépassement : `429` (`RATE_LIMITED`) en `problem+json` avec `Retry-After`. En-têtes `X-RateLimit-Limit`, `-Remaining`, `-Reset` à ajouter au contrat lors de leur mise en place. Pas de limitation « par clé API » : les personnes et les terminaux n'en ont pas | contrat + document du porteur, ajusté |
| Base locale mobile | SQLCipher ; clé de la base **enveloppée par une clé AES-GCM de l'Android Keystore** (non exportable), `journal_mode = WAL`, `synchronous = FULL`. Le code PIN identifie le vendeur ; il ne chiffre pas la base | SPEC §8.2 |

## 5. Propositions écartées (ADR-78)

| Proposition du document | Raison |
|---|---|
| PostgreSQL 16 | `transaction_timeout` (PostgreSQL 17) exigé pour le rôle applicatif (SPEC §13.7, ADR-55) |
| Erreurs `{ success: false, error: { code, message, details } }` | Contrat RFC 9457 déjà implémenté et testé sur toutes les routes |
| Pagination `page` / `per_page` avec `meta.total` | Contrat par curseur ; un total exact coûte un comptage sous RLS à chaque page |
| Idempotence dans Redis (UUID v4, 24 h) | Une écriture validée doit garder sa réponse : enregistrement dans la même transaction ; la clé d'un terminal est la clé du grand livre |
| Redis, ioredis | Plus nécessaire sans l'idempotence ; à reconsidérer seulement pour des compteurs de débit partagés |
| Prisma (ORM et migrations) | Règles en fonctions SQL (SPEC §2.2), migrations SQL pures, accès par `TenantTx` vérifié par un test d'architecture |
| Fastify 4 (`@nestjs/platform-fastify`) | Express en place. Le document se trompait : NestJS 11 utilise Fastify **5** ; Fastify 4 n'est plus pris en charge |
| @nestjs/jwt, @nestjs/passport | Les jetons sont émis par le serveur d'identité externe ; l'API ne fait que les vérifier (`jose`) |
| jose 5 | 6.2.12 en place et vérifiée |
| TypeScript 5.8 | 5.9.3 en place |
| Clé SQLCipher dérivée du PIN (PBKDF2) | Un terminal sert plusieurs vendeurs et garde un journal hors ligne qui vaut de l'argent : un PIN changé ou oublié le rendrait illisible |
| Throttling AWS API Gateway par clé API et par organisateur | Pas de clé API pour les personnes ni les terminaux (jetons OIDC, jetons d'appareil, mTLS) |
| Nginx pour HSTS | Absent de l'architecture AWS cible |

## 6. Conservation des clés d'idempotence

Tranché le 09/10/2026 (ADR-79, ex-OP-N40) : 30 jours par défaut (`IDEMPOTENCY_TTL_HOURS` = 720), conformément au
contrat ; les clés des terminaux, qui sont aussi la clé du grand livre, sont conservées pour toujours.

## 7. Passerelle locale (mission 8, dans `main` par la PR #12 le 13/11/2026)

Aucune dépendance nouvelle : `apps/gateway` n'utilise que des paquets déjà en place dans `apps/api` (`@nestjs/*` 11.2.7, `pg` 8.23.1,
`jose` 6.2.12, `@peculiar/x509` 2.1.0, `canonicalize` 5.1.0, `cbor2` 2.3.0, `structured-headers` 2.1.0, `tsx` 4.23.15), aux mêmes versions
exactes (ADR-78) ; `tools/edge-admin` : `@peculiar/x509`, `pg`, `reflect-metadata`.

| Domaine | Logiciel | Version | Statut | Remarque |
|---|---|---|---|---|
| Image de la passerelle | `node:22-bookworm-slim` | épinglée par condensat (relevé le 10/11/2026) | en place (branche de la mission 8) | `apps/gateway/Dockerfile` : exécution par `tsx` comme l'API, utilisateur non-root, aucun secret dans l'image, sonde de santé en HTTPS ; contexte de construction : racine du dépôt |
| Base locale du site | PostgreSQL | `postgres:17` épinglée par condensat (`docker-compose.site.yml`) | en place (branche de la mission 8) | rôle unique `edge_app` (OP-N111, ADR-166) ; migrations `edge-0001` à `edge-0010` |
| Balayage de l'image | Trivy | image épinglée par condensat dans le job CI `gateway-e2e` | **retiré le 02/12/2026** (mission A, revue terminée, non mergée) | **Scan retiré avec le job `gateway-e2e` (décision du porteur du 02/12/2026 : passerelle reportée en V2) ; à rétablir avec la V2** ; historique : bloquant sur HIGH et CRITICAL corrigeables (`--ignore-unfixed`, décision 56) ; à éprouver sur un exécuteur réel (base de vulnérabilités, durée) ; 27/11/2026 (PR #29) : correctifs Debian appliqués à la construction (`apt-get upgrade` dans l'étage d'exécution), la base officielle épinglée n'ayant pas le correctif de CVE-2025-6020 (libpam, deb12u3) ; balayage relancé localement : 0 HIGH ou CRITICAL corrigeable |
| Stockage matériel de clés | module à choisir (HSM, TPM ou PKCS#11) | — | cible (mission 12b) | faux refusé en production ; clé TLS client en fichier durci jusqu'alors (OP-N100, OP-N113, ADR-168) ; purge des secrets : limites OP-N106 et OP-N118 |

Enrôlement : le `central_url` du fichier d'enrôlement doit finir par `/v1` (le client de la passerelle ajoute les chemins `/edge/*` à cette base).

## 8. Adaptateurs des fournisseurs choisis (mission 12b-1, review du 27/11/2026, non fusionnée)

Quatre dépendances nouvelles installées dans `apps/api/package.json` et `package-lock.json` (32 paquets ajoutés au verrou, `registry.npmjs.org` avec intégrité, aucun script d'installation, relecture de WP01), versions exactes vérifiées au plan (registre officiel, mainteneur, aucun script `preinstall`/`install`/`postinstall`, version d'au moins une semaine ; revue contradictoire faite, `kitty-specs/adaptateurs-fournisseurs-choisis-01M8BXJA/research.md` R-01) :

| Domaine | Logiciel | Version | Statut | Remarque |
|---|---|---|---|---|
| HTTP sortant des PSP | axios | 1.21.1 (publiée le 09/11/2026) | installée (mission 12b-1) | cible déjà fixée par la pile ; `fetch` natif écarté pour respecter ADR-78 |
| AWS | @aws-sdk/client-kms | 3.1172.0 (18/11/2026) | installée (mission 12b-1) | clés des bracelets et des snapshots |
| AWS | @aws-sdk/client-secrets-manager | 3.1172.0 | installée (mission 12b-1) | identifiants des PSP, par détenteur des fonds |
| AWS | @aws-sdk/client-s3 | 3.1172.0 | installée (mission 12b-1) | copie des scellements, Object Lock |

Écartées : bibliothèques officielles Stripe et PayDunya (surface large pour quelques appels). Installation avec `--ignore-scripts` puis vérification du lockfile ; les paquets transitifs `@smithy/*` du SDK AWS sont relus à la revue.

## 9. Compte d'envoi des e-mails (mission 14f, plan du 07/12/2026, prévu, non implémenté)

Une dépendance nouvelle prévue, dans `apps/api/package.json` seulement (DM `01M98581WGBCSABW4DB0RB43B3`, DIRECTIVE_051) :

| Domaine | Logiciel | Version | Statut | Remarque |
|---|---|---|---|---|
| Envoi SMTP de l'e-mail d'essai | nodemailer | version exacte épinglée au lot (pas de `^`) | prévue, non installée | licence MIT-0 ; contrôles à rendre au lot : aucune dépendance transitive, `npm audit --omit=dev`, provenance, aucun script d'installation, `npm ci` propre ; **ADR à écrire au lot** ; `logger` et `debug` coupés, TLS exigé |

Écartés : client SMTP écrit à la main (risque plus grand), service d'envoi HTTP (nouveau prestataire). Le mot de passe SMTP est scellé par un anneau de clés applicatif (AES-256-GCM, `SMTP_KEYRING`), sans paquet nouveau (`node:crypto`).

## 10. Contrôle d'accessibilité du back-office (mission 14k, WP19, installé le 09/12/2026)

Une dépendance de développement nouvelle, installée dans `apps/back-office/package.json` seulement (DM `01M9DDQSB634H728VW9ED8KWXX`, DIRECTIVE_051) :

| Domaine | Logiciel | Version | Statut | Remarque |
|---|---|---|---|---|
| Contrôle automatique d'accessibilité des écrans nouveaux (NFR-003) | `@axe-core/playwright` (tire `axe-core` 4.14.1, même licence) | 4.14.1 (exacte, sans `^`) | en place (développement seulement) | licence MPL-2.0 (paquet et `axe-core`) ; installé par `npm install --ignore-scripts` ; aucun script d'installation (ni `install` ni `postinstall`) ; provenance SLSA publiée par le registre ; `npm audit` avant et après : 24 vulnérabilités modérées, 0 haute, 0 critique (inchangé, aucune ajoutée) ; `npm ci` propre ; pair `playwright-core` déjà présent ; absente de l'image de production (dépendance de développement du back-office, utilisée par `e2e/a11y/` seulement) |

Écarté : tests clavier seuls (couverture moindre). Aucun paquet d'interface n'est ajouté : liste cherchable, panneau latéral et sélecteur de date sont écrits dans le projet.

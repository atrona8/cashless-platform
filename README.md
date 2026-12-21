# Kit de départ pour l'agent de développement — système cashless multi-tenant

Lire dans cet ordre :

1. `docs/SPECIFICATION.md` : ce qu'il faut implémenter (normatif).
2. `docs/POINTS_OUVERTS.md` : ce qui n'est pas décidé ; valeurs par défaut à coder. Aucun point ne bloque plus le code. Les questions de la revue n° 2 sont toutes tranchées (ADR-72 à ADR-77).
3. `docs/DECISIONS_ADR.md` : pourquoi (à consulter avant de remettre une règle en cause).
4. `docs/sync_protocol.md` et `packages/contracts/openapi.yaml` : protocole hors ligne et contrat d'API (normatifs).
5. `docs/REVUE_COHERENCE_2.md` : revue de cohérence n° 2 du 2 octobre 2026 (partie A appliquée au schéma, aux tests et aux documents ; questions Q1 à Q6 toutes tranchées). `docs/REVUE_COHERENCE.md` (n° 1, 30 septembre 2026) est archivée.
   Ne pas lire `docs/archive/` : documents obsolètes, gardés pour l'historique.
6. `PRD.md` : le besoin et le périmètre. `CLAUDE.md` : règles de travail des agents. `docs/00-README-onboarding.md` : documentation continue du projet.

Vérifier l'environnement :

```bash
cd packages/ledger-sql
python3 moteur_ecritures_reference.py                      # tous les cas OK
createdb cashless && psql -d cashless -v ON_ERROR_STOP=1 -f schema_grand_livre_cashless.sql -f roles.sql
pg_prove -d cashless tests_grand_livre_cashless.sql scenario_reference_test.sql   # toutes les assertions passent
python3 ../tag-format/vecteurs_test_bracelet.py            # vecteurs du bracelet
```

Le scénario de référence rejoue l'événement complet jusqu'à la clôture (`CLOSED`) et au verrouillage du grand livre (`LOCKED`).

## Scripts du projet

Commandes lancées depuis la racine du dépôt, sauf mention contraire. Les variables d'environnement sont
citées par leur nom seulement ; les valeurs de démonstration sont dans les fichiers `.env.example` et
dans les README des dossiers concernés.

### Démarrer les serveurs

| Commande | Ce qu'elle démarre |
|---|---|
| `npm run build -w @cashless/api` puis `npm run start -w @cashless/api` | API publique (`main.ts`), port `PORT` (défaut 3000), documentation d'API activée. Variables : `NODE_ENV`, `DATABASE_URL_APP`, `DATABASE_URL_PLATFORM`, `OIDC_ISSUER`, `OIDC_AUDIENCE`, `OIDC_JWKS_URI`, `TRUST_PROXY_HOPS` ; délais facultatifs (ADR-396) : `DB_CONNECT_TIMEOUT_MS` (3000), `HTTP_KEEP_ALIVE_TIMEOUT_MS` (65000, plus long que le délai d'inactivité du répartiteur de charge), `HTTP_HEADERS_TIMEOUT_MS` (20000), `HTTP_REQUEST_TIMEOUT_MS` (120000) |
| `npm run start:tag-keys -w @cashless/api` | Processus des clés de bracelet (`POST /media/auth-keys`). Base : `DATABASE_URL_TAGKEYS` |
| `npm run start:personalization -w @cashless/api` | Processus de personnalisation des bracelets. Base : `DATABASE_URL_PERSO` |
| `npm run start:vendor-pin -w @cashless/api` | Routes internes du code du vendeur, écoute locale, port `VENDOR_PIN_PORT` (défaut 3003), hôte `VENDOR_PIN_HOST`. Base : `DATABASE_URL_PIN` |
| `npm run start:edge -w @cashless/api` | Processus `edge` (`/edge/*`), port `EDGE_LISTEN_PORT`, certificats `EDGE_TLS_CERT_FILE`, `EDGE_TLS_KEY_FILE`, `EDGE_CA_CERT_FILE`. Base : `DATABASE_URL_EDGE`. Refuse de démarrer en production (ADR-304) |
| `npm run start:maintenance -w @cashless/api -- --once` | Processus de maintenance, sans route : purges (nonces, essais d'enrôlement des terminaux), scellement, contrôles permanents et alertes, rappels de clôture ; `--once` : un passage, `--list` : ce qui attend, sans rien écrire. Base : `DATABASE_URL_MAINT` |
| `npm run start:psp-poller -w @cashless/api -- --once` | Travailleur d'interrogation des PSP (mêmes options `--once`, `--list`) |
| `npm run start:snapshot-signer -w @cashless/api` | Signature des snapshots hors ligne, repasse toutes les `SNAPSHOT_POLL_SECONDS` ; `--once`, `--list`. Base : `DATABASE_URL_SNAPSIGN` |
| `npm run start:snapshot-content -w @cashless/api -- --once` | Production du contenu des snapshots ; `--once`, `--list`. Base : `DATABASE_URL_SNAPCONTENT` |
| `npm run start:tag-check -w @cashless/api -- --once` | Contrôle quotidien des mots de passe de bracelets stockés. Base : `DATABASE_URL_TAGCHECK` |
| `npm run start:notifier -w @cashless/api -- --once` | Notifications (COM-08) ; `--once`, `--list` |
| `npm run start:key-admin -w @cashless/api -- --list` | Commande d'administration des clés, lancée par l'exploitant ; `--list` ou `--once`. Base : `DATABASE_URL_KEYADMIN` |
| `npm run dev -w @cashless/back-office` | Back-office Next en développement, port 3100. Variables : `BO_ENV`, `BO_PUBLIC_URL`, `BO_API_BASE_URL`, `BO_OIDC_ISSUER`, `BO_OIDC_CLIENT_ID`, `BO_OIDC_CLIENT_SECRET`, `BO_SESSION_*` (modèle : `apps/back-office/.env.example`) |
| `npm run build -w @cashless/back-office` puis `npm run start -w @cashless/back-office` | Back-office compilé, port 3100. `BO_SESSION_STORE=memory` garde les sessions en mémoire |
| `node tools/dev-https/relais-https.mjs` | Relais `https://localhost:3443` vers le back-office (cookies `Secure` sous Safari). Variables : `RELAIS_PORT`, `RELAIS_CIBLE`, `RELAIS_CERT`, `RELAIS_CLE` ; certificats faits par `mkcert`. Développement seulement |
| `npm run start -w @cashless/gateway` | Passerelle locale, port `GATEWAY_LISTEN_PORT` (défaut 8443) et `GATEWAY_ADMIN_PORT`. Variables : `GATEWAY_DATABASE_URL`, `GATEWAY_CENTRAL_URL`, `GATEWAY_IDENTITY_*` ; liste complète dans `apps/gateway/src/config/config.ts` |
| `npm run migrate -w @cashless/gateway` | Migrations `edge-NNNN` de la base locale de la passerelle, puis arrêt |
| `docker compose -f apps/gateway/docker-compose.site.yml --env-file site.env up -d` | Déploiement de site de la passerelle (PostgreSQL 17 voisin, volumes sur disque chiffré). `site.env` hors dépôt ; voir `docs/procedure-site-passerelle.md` |
| `docker compose -f tools/keycloak/docker-compose.yml up -d` | Keycloak de démonstration, `127.0.0.1:8180`, royaume `cashless`. Copier d'abord `tools/keycloak/.env.example` en `.env` ; démonstration seulement |
| `bash tools/dev-db/setup.sh` | Poste **Windows** (Git Bash) : installe une fois le cluster PostgreSQL 17 privé (sans Docker, avec pgTAP et `pg_prove`). Idempotent |
| `bash tools/dev-db/start.sh` et `bash tools/dev-db/stop.sh` | Démarre et arrête ce cluster (`127.0.0.1:5433`, base `cashless_test`) |
| `colima start` puis `docker start cashless-platform-pg17` | Poste **macOS** : base de développement dans Docker (PostgreSQL 17, pgTAP installé, `127.0.0.1:5433`, voir `.github/CI.md`). Même port et mêmes bases que le cluster de `tools/dev-db` |
| `source tools/dev-db/env.sh` | Pose `PG*`, `NODE_ENV=development`, `TRUST_PROXY_HOPS` et les mots de passe locaux des rôles ; toutes les valeurs sont surchargeables |
| `bash tools/demo-back-office/demarrer.sh` | Démo du checkout : PostgreSQL et Keycloak (conteneurs Docker), API sur 3000, back-office compilé sur 3100, base `cashless_demo`. `REINIT_DB=1` efface et remplit la base ; `API_PORT`, `BO_PORT`. Refuse `NODE_ENV=production` |
| `bash tools/demo-back-office/arreter.sh` | Arrête l'API et le back-office de la démo, par PID ; laisse PostgreSQL et Keycloak |

Un processus de l'API refuse de démarrer sans `NODE_ENV` (`production`, `development` ou `test`) ; un
faux (identité, KMS, terminal) fait refuser le démarrage en production.

L'archive d'export de l'API (voir « Outils d'exploitation ») embarque ses propres scripts :
`tools/export/files/demarrer-local.sh` (base Docker sur le port 5434, migrations, données de démo,
API sur `PORT`, défaut 80, tunnel ngrok ; options `--fond`, `--redemarrer` ; variables `REINIT_DB`,
`DEMO_DATA`, `PGDATABASE`, `TRUST_PROXY_HOPS`) et `tools/export/files/arreter-local.sh` (options
`--api-seule`, `--base`). Ils se lancent depuis le dossier de l'archive.

### Base de données (migrations, remise à zéro, pgTAP)

| Commande | Rôle |
|---|---|
| `npm run migrate -w @cashless/ledger-sql` | Applique les migrations du grand livre, puis `roles.sql` et `post-roles.sql`, en une transaction. Connexion propriétaire : `DATABASE_URL_OWNER` |
| `npm run bootstrap-admin -w @cashless/ledger-sql -- --issuer <iss> --subject <sub> --name <nom>` | Crée le premier administrateur de la plateforme (idempotent). Options `--email`, `--phone` |
| `npm run reset-db -w @cashless/ledger-sql` | Recrée la base `PGDATABASE` (défaut `cashless_test`), migrations et rôles compris |
| `npm run test:pgtap -w @cashless/ledger-sql` | Suites pgTAP de référence puis celles de `tests/*.sql`. Exige `pg_prove` |
| `npm run db:create -w @cashless/back-office` | Crée la base `cashless_bo` et le rôle `cashless_bo_app` (idempotent, refusé si `BO_ENV=production`). Variable : `BO_SESSION_DATABASE_ADMIN_URL` |
| `npm run db:migrate -w @cashless/back-office` | Migrations de `apps/back-office/db/migrations` puis `grants.sql`. Variable : `BO_SESSION_DATABASE_OWNER_URL` |
| `python3 tools/dev-db/build_pgtap.py <source pgTAP> <share/extension> <système>` | Construit l'extension pgTAP sans `make` ; appelé par `setup.sh`, pas à la main |

### Contrat d'API (génération TS et Dart, gardes de stabilité, x-roles)

| Commande | Rôle |
|---|---|
| `npm run generate` | Régénère les types TypeScript de `packages/contracts/generated/` depuis `openapi.yaml` |
| `npm run generate:dart -w @cashless/contracts` | Régénère les types Dart (`packages/contracts/dart/lib`) ; exige le SDK Dart |
| `npm run check -w @cashless/contracts` | Échoue si les types TypeScript ou Dart sont périmés (`--check` pour Dart) |
| `npm run check:stability` | Compare `openapi.yaml` à la référence épinglée (`contract-baseline.json`) puis joue les tests des gardes. Code 2 : différence refusée |
| `node tools/contract-stability/check-baseline-decision.mjs` | Échoue si `contract-baseline.json` change sans ligne `Décision du porteur : <date> ADR-<n>`. Options `--repo`, `--main-ref`, `--file`, `--adr` |
| `node tools/contract-stability/x-roles/apply.mjs [--check] [--repin <pointeur>]` | Écrit `x-roles` dans le contrat depuis `roles.json` et met à jour la référence ; `--check` n'écrit rien. Un `--repin` suppose une décision du porteur |
| `tools/contract-stability/x-roles/guard.mjs` | Garde de présence des `x-roles` ; module appelé par les tests, pas une commande |

### Tests et CI

| Commande | Rôle |
|---|---|
| `npm test` | `jest` de chaque espace de travail qui en a un (API, back-office, passerelle, règles partagées, format des bracelets, edge-admin) |
| `npm test -w @cashless/api -- <motif>` | Jest de l'API sur une suite ; `--runInBand` pour les suites de concurrence et de latence. Les tests visent la base de `PGDATABASE` |
| `npm test -w @cashless/back-office` | Jest du back-office (dont `test/ui/i18n-*.test.ts`) |
| `npm run e2e -w @cashless/back-office` | Parcours Playwright du back-office |
| `npm test -w @cashless/gateway -- --runInBand --forceExit` | Intégration de la passerelle, en série |
| `node --test tools/ci/classer.test.mjs` | Limites figées du classement de la CI |
| `node tools/ci/classer.mjs` | Classe les changements : CI complète (job `ledger`) ou courte (`leger`), écrit `complet=true|false`. `--lecteurs-doc api` ou `tools` liste les suites qui lisent la doc |
| `node tools/ci/local.mjs` | CI locale : rejoue les étapes de `.github/workflows/ledger-tests.yml` sur le poste, dans un PostgreSQL 17 neuf (conteneur `cashless-ci-local`, port 55433) |
| `node tools/ci/local.mjs --job ledger` (ou `leger`) | Force le job |
| `node tools/ci/local.mjs --liste` | Numérote les étapes du job sans rien lancer |
| `node tools/ci/local.mjs --de 3 --a 12` | Joue seulement les étapes 3 à 12 (la batterie complète dépasse 45 min : la lancer par tranches) |
| `node tools/ci/local.mjs --verifier` et `--reparer` | Contrôle le poste (Docker, image, port, `psql`, Python, Dart, Node, git) ; `--reparer` corrige ce qui peut l'être |
| `node tools/ci/local.mjs --arreter` | Supprime le conteneur de la CI locale |

Réglages de la CI locale : `CI_LOCAL_PORT`, `CI_LOCAL_CONTENEUR`, `CI_LOCAL_IMAGE`,
`CI_LOCAL_MAX_CONNEXIONS`, `CI_LOCAL_JEST_WORKERS`, `CI_LOCAL_PG_BIN` (options équivalentes
`--port`, `--conteneur`, `--image`, `--max-connexions`, `--jest-workers`). Journaux dans le
dossier de cache de l'utilisateur, sous `cashless-ci-local/`.

### Qualité (lint, Prettier, typecheck)

| Commande | Rôle |
|---|---|
| `npm run lint` | ESLint sur tout le dépôt |
| `npm run typecheck` | `tsc --noEmit` de chaque espace de travail. Lire le code de sortie, pas la sortie filtrée par `\| tail` |
| `npm run format` | Prettier, écrit les fichiers (lignes de 100 caractères) |
| `npm run format:check` | Prettier, contrôle sans écrire |

### Back-office (i18n, génération des rôles et des codes d'audit)

| Commande | Rôle |
|---|---|
| `npm run i18n:status -w @cashless/back-office` | État des traductions ; échoue s'il manque une clé en en, es, it ou pt |
| `npm run gen:roles -w @cashless/back-office` | Génère `src/generated/operation-roles.ts` depuis les `x-roles` du contrat ; `--check` pour contrôler |
| `node apps/back-office/scripts/gen-audit-codes.mjs [--check]` | Génère `src/generated/audit-codes.ts` (codes d'action et types d'objet de l'audit) ; aucun script npm |
| `npm run gen:screen-map -w @cashless/back-office` | Génère `docs/maquettes-backoffice-v2/carte-ecrans.md` depuis `screen-map.json` ; `--stdout` pour afficher |

### Outils d'exploitation (export, sauvegarde, outils `tools/*`)

| Commande | Rôle |
|---|---|
| `bash tools/export/export-clean.sh [REF]` | Produit dans `exports/` deux archives datées à partir d'un commit (défaut `HEAD`) : kit client et API ; contrôle des fichiers interdits et des motifs de secrets |
| `npm run edge-admin -- <commande>` | Administration des passerelles (inscription, révocation, rotation de certificat, échange de rôles). Sortie expurgée ; formats : `tools/edge-admin/FORMATS.md` |
| `npm run device-keys -w @cashless/api -- create-ca --out <pem>` | Crée dans le KMS la clé de l'autorité des terminaux et son certificat ; `create-token-key --jwks <fichier>` pour une clé de jetons. Refusé en production |
| `npm run essai -w @cashless/api -- <service> [--sandbox]` | Essai d'un service externe (PSP, WhatsApp) contre le vrai service ; compte rendu JSON sans secret. Refusé en production |
| `bash tools/keycloak/verifier-jeton.sh <identifiant> [--altere]` | Vérifie qu'une personne de démo obtient un jeton accepté par l'API (`API`, défaut `http://localhost:3999`). Variable : `CASHLESS_DEMO_PASSWORD` |
| `bash tools/keycloak/verifier-auth-time.sh [identifiant]` | Vérifie `auth_time` et `max_age` côté Keycloak. Variables : `CASHLESS_DEMO_PASSWORD`, `CASHLESS_BO_CLIENT_SECRET` |
| `bash tools/keycloak/verifier-theme.sh` | Vérifie le thème de connexion sur un conteneur Keycloak jetable (port 8181), supprimé ensuite |
| `bash tools/activite-simulee/generer.sh` | Recrée la base `cashless_demo` (conteneur `cashless-activite-pg`, port 5435, horloge simulée au 1er juin 2026) et la remplit d'activité simulée. `EVENEMENTS`, `DEPART`. Détruit cette base |
| `npx tsx tools/demo-data/seed-demo.ts` | Amorce les données de démo (aussi `seed-staff.ts`, `seed-*-demo.ts`) ; idempotent, refusé en production. Lu par `demarrer.sh` ; voir `tools/demo-data/README-plateforme.md` |
| `node tools/export/files/exemple-app-festivalier.mjs` | Exemple de client festivalier contre l'API (variables `API`, `CLAIM_CODE`, `MERCHANT_QR`) |
| `bash tools/nfc-bench/android/run_jvm_tests.sh` | Tests JUnit de la logique du banc NFC sur la JVM (`KOTLINC_HOME`, `JUNIT_JAR`, `HAMCREST_JAR`) |
| `python3 tools/nfc-bench/reference/analyse_mesures.py mesures/*.csv` | Tableau Markdown des CSV exportés par le banc NFC ; `--par-telephone` regroupe par téléphone |

### Grand livre et format des bracelets

Ne jamais modifier les `.sql` générés de `packages/ledger-sql/` : modifier les générateurs ou
`scenario_reference.json`.

| Commande | Rôle |
|---|---|
| `python3 packages/ledger-sql/gen_tests.py` | Génère `tests_grand_livre_cashless.sql` |
| `python3 packages/ledger-sql/gen_golden.py` | Génère `scenario_reference_test.sql` depuis `scenario_reference.json` |
| `npm run check:generated -w @cashless/ledger-sql` | Échoue si les suites pgTAP commitées diffèrent de ce que produisent les générateurs |
| `python3 packages/ledger-sql/moteur_ecritures_reference.py` | Calculs de référence du moteur d'écritures |
| `python3 packages/tag-format/vecteurs_test_bracelet.py` | Vecteurs du bracelet du kit |
| `npm run vectors -w @cashless/tag-format` | Fige ces vecteurs dans `vectors/vectors.json` (`--check` pour contrôler) ; exige le module `cryptography` |

Règle : en cas de contradiction, les tests font foi (SPECIFICATION §0.3) ; le schéma de référence est le résultat des migrations, pas `schema_grand_livre_cashless.sql` (ADR-400) ; un ADR « Acceptée » postérieur au schéma prime sur le schéma, qui se corrige par migration (ADR-394). On modifie les générateurs (`gen_tests.py`, `gen_golden.py`) ou `scenario_reference.json`, jamais les fichiers `.sql` générés.

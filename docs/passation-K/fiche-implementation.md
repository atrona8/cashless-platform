# Fiche commune — implémentation et relecture des lots (mission K, profil de l'utilisateur)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `profil-utilisateur-01M9MNK0` (`<M>` = `<R>/kitty-specs/profil-utilisateur-01M9MNK0`).
- **Branche** : planification et fusion sur `feat/profil-utilisateur`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission profil-utilisateur-01M9MNK0
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md`, qui **fait foi** sur les noms, codes, messages, chemins et la répartition des
   fichiers communs (§0 et §4). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/profil-utilisateur-01M9MNK0-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord, **depuis la racine du dépôt**,
   `bash <R>/docs/passation-K/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

Décisions du porteur du 12/12/2026 (spec : 9 décisions ; plan : 4 décisions ; ADR-353 à 355). Un **profil** (date de
naissance, sexe `FEMALE`/`MALE`/`UNDISCLOSED`, ville, quartier, photo facultative) s'ajoute au **compte festivalier**
(`customer_identity`) et à la **personne du personnel** (`app_user`, personne de la plateforme comprise). Profil
**complet** = date de naissance + sexe (+ numéro vérifié pour le personnel). Profil demandé à chaque connexion, **jamais
bloquant**. Le festivalier change son numéro par code à usage unique ; le personnel fait vérifier le sien par code.
**Lecture nominative** par l'utilisateur, `OPERATOR_ADMIN` de son prestataire, `PLATFORM_ADMIN` par
`/operators/{operator_id}/…` ; chaque lecture par un tiers = une ligne d'audit (identifiants seuls). Le profil d'une
personne de la plateforme n'est lu que par elle-même. **Statistiques** par événement (`ORGANIZER_ADMIN`,
`OPERATOR_ADMIN`) : grille tranche d'âge × sexe, case < 5 masquée, **aucun total**. **Photo** chiffrée en base
(`PROFILE_KEYRING`, écart accepté OP-N326). **Purge** des profils échus (`rules.retention_days`, défaut 395 jours) par
le processus `maintenance`. Hors mission : contrôle d'âge à la vente (mission KA), anonymisation du compte (OP-N328).

- **Documents** : WP01 (ADR, OP, SPEC §13.5) en premier, sans dépendance.
- **Base** : WP02 (`0126`, tables) → WP03 (`0127`, fonctions, droits de toute la mission dans `post-roles.sql`).
- **Contrat** : WP04, en parallèle de la base. **Coffre** : WP05, en parallèle.
- **Serveur** : WP06 (profil par soi-même), WP07 (téléphone par code), WP08 (lecture du support, statistiques) ;
  WP09 (purge, balayages transverses) en dernier.
- **Back-office** : WP10 (après WP04).

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Écarts déjà acceptés** : **OP-N326** (clé de la photo dans la configuration du processus public). Aucun autre
  pour K. La production reste fermée (OP-B3, OP-N327 avis du juriste).
- **Aucun faux en production** (règle 2) ; les tests existants restent verts **sans changement d'attente**.
- Migrations nouvelles seulement (`0126`, `0127`) ; jamais de `.sql` généré modifié (`tests_grand_livre_cashless.sql`,
  `scenario_reference_test.sql`, `schema_grand_livre_cashless.sql`). **Aucune migration ne nomme un rôle
  `cashless_*`** (droits : `post-roles.sql`, WP03 seul).
- **Codes d'erreur de la base** : CL083 à CL085 seulement (`interfaces.md` §1.4) ; la mission C tient CL078 à CL082.
- Chaque règle nouvelle entre par **un test qui échoue avant le code**.
- **Sources** : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPECIFICATION > PRD. Dans la
  mission, `interfaces.md` fait foi.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus (SQL nouveau compris). **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan, jamais en tâche de fond) : sauvegarde, retire
  le contrôle, constate l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Données du profil** (date de naissance, sexe, ville, quartier, octets de photo, numéro) : jamais dans un journal,
  une réponse d'erreur, une ligne d'audit, un chemin ou une requête d'URL, un message de commit. Fixtures de photo :
  PNG 1×1 et JPEG minimal générés dans le test.
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`, jamais à sa racine.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_kwpXX` (relecture : `cashless_krvXX`). Vérifie que `docker ps` montre
  `cashless-platform-pg17` ; sinon, arrête-toi et signale-le. **La mission C tourne en parallèle** avec ses propres
  bases `cashless_wpXX` : n'y touche pas.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_kwpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste. Lanceur par `psql`, depuis la racine de la lane :
  `PGDATABASE=cashless_kwpXX bash <R>/docs/passation-K/scripts/pgtap.sh` (toutes les suites) ou
  `… pgtap.sh tests/<f>.sql` (chemin relatif à `packages/ledger-sql`). Il échoue sur un `not ok`, une erreur SQL ou un
  plan non tenu. `reset-db` avant pgTAP si Jest a tourné sur la base.
- **Jest**, depuis `apps/api` de la lane, **dans le même appel Bash** :
  1. `export PGDATABASE=cashless_kwpXX; source ../../tools/dev-db/env.sh; env | grep DATABASE_URL` : **toutes** les
     URL doivent viser ta base ;
  2. puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit`.
- **Mode accéléré** (décision du porteur du 02/12/2026) : seulement les tests ciblés de ton lot ; la batterie complète
  est lancée une fois par l'orchestrateur avant la PR. **Interdits** : jamais de batterie complète, jamais de test en
  tâche de fond. Ne touche jamais à l'API partagée du porteur (ngrok, `exports/cashless-api-main`). Aucun `pkill`.
- **Instabilités connues** : `claim-code-order.spec.ts`, `auth-keys.spec.ts`, `transverse/migrate-lock.spec.ts`,
  `vendor-pin-bounds.spec.ts`, `devices/rotation.spec.ts` (401 au lieu de 400 en local), `tests_event_ledger.sql`
  63-66, `sync-pack-verified-bound.spec.ts` sous charge.

## Fin d'implémentation

1. `npx eslint <tes fichiers TS>`, `npx prettier --check <tes fichiers>`, `npx tsc --noEmit -p apps/api/tsconfig.json`
   (lis le **code de sortie**, jamais à travers `| tail`) ; back-office : `npx tsc --noEmit -p apps/back-office`.
2. Dans la lane : `git add <tes fichiers>`, puis `git commit -m "feat(WPxx): …"`, message terminé par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push. WP04 : le message contient aussi la
   ligne `Décision du porteur : 12/12/2026 DM-01M9MQ08S21VQCBJQ9D0NP6RSR`.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission profil-utilisateur-01M9MNK0`.
4. `bash <R>/docs/passation-K/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission profil-utilisateur-01M9MNK0
   --note "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; retouches hors carte ; écarts (renforcent ou
   affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ; preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : voir la section suivante.
- **Gardes transverses à relancer** selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`,
  `tests_default_acl.sql`, `tests_user_profile.sql`, `tests_user_profile_functions.sql`,
  `apps/api/test/unit/errors/sqlstate-map.spec.ts`, `test/integration/transverse/errors.spec.ts`,
  `test/unit/architecture.spec.ts`, `node tools/contract-stability/check.mjs`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Relecture : à tenter de casser (mission K)

Un profil lu ou écrit pour un autre compte que celui du jeton ; un jeton festivalier accepté sur `/staff/me/*` ou un
jeton du personnel sur `/me/*` ; un profil d'un autre prestataire lu par `OPERATOR_ADMIN` (doit rendre 404) ; un
`PLATFORM_ADMIN` qui lit sans prestataire dans le chemin, ou qui lit le profil d'une personne de la plateforme ; un
`ORGANIZER_ADMIN`, `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` ou `PERSONALIZER` qui lit un profil nominatif ; une
lecture par un tiers sans ligne d'audit, ou une ligne d'audit qui contient une valeur du profil ; une donnée du profil
dans une URL, un journal ou une réponse d'erreur ; une date de naissance future acceptée ; un sexe hors liste ; un
GIF, SVG ou HTML déguisé accepté comme photo ; une photo de plus de 2 Mio acceptée ; une photo lisible après
suppression ou après la purge ; une photo d'un compte ouverte avec l'enveloppe d'un autre ; un démarrage en
production sans `PROFILE_KEYRING` ; un numéro changé sans code, avec le code d'un autre usage ou d'un autre compte ;
un numéro déjà pris dont le refus révèle le titulaire ; une case de statistiques de 1 à 4 visible ; un total ou une
marge qui permet de déduire une case masquée ; un événement d'un autre organisateur lu ; un profil récent purgé ou un
profil échu gardé ; un bracelet anonyme rattaché à un profil ; une migration qui nomme un rôle ; un `.sql` généré
modifié.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Analyse (12/12/2026, `analysis-report.md`, verdict « prêt »)** :
  - **I1, I2, I3** (WP01) : ADR-353 consigne le renforcement du code (E2 plus strict que NFR-004) ; OP-N328 porte le
    téléphone laissé au compte (FR-013) ; ADR-355 consigne la lecture des statistiques par `OPERATOR_ADMIN`.
  - **C1** (WP03) : index qui servent `event_audience_stats` (`wallet (ledger_id, customer_id)` s'il n'existe pas déjà,
    à vérifier) ; aucune mesure de temps exigée en mode accéléré.
  - **F1, F3** : `interfaces.md` prime sur `data-model.md` et `research.md`.
  - **U1** (WP04, WP09) : la matrice `x-roles` est rouge entre WP04 et WP09 ; seul WP09 la lance.
- **Relectures (12/12/2026)** :
  - `npx tsc --noEmit -p apps/back-office` sort à 1 sur `feat/profil-utilisateur` même sans la mission (1 384 erreurs,
    toutes dans `apps/back-office/test/`, matchers jest-dom) : **préexistant**. Critère : aucune erreur hors de `test/` et
    aucune erreur nouvelle (comparer à la liste de la base, sans numéros de ligne).
  - pgTAP : `tests_14k_rights`, `tests_9b_rights`, `tests_refund_drops` rouges sans la mission K : rôle serveur
    `cashless_bo_app` (base de développement du back-office) en trop dans l'inventaire des rôles. **Préexistant**,
    ne pas toucher au rôle ni aux tests.
  - La suite pgTAP complète dure ~35 min sur ce poste : lance tes suites et les gardes transverses listées en
    « Relecture » (`tests_execute_grants`, `tests_definer_search_path`, `tests_default_acl`,
    `tests_definer_trigger_writers`, `tests_offline_rights`, suites du profil), pas la suite complète.
  - WP04 a ajouté `apps/api/test/unit/contracts/mission-k-strip.ts` (retrait des ajouts K pour les tests figés).
- **E9 et E10 (12/12/2026, `interfaces.md` §0) priment sur les prompts** :
  - **WP07** : `requestPhoneChange` ne refuse **plus** un numéro pris avant l'envoi (contrairement à T031 du prompt) :
    le code part dans tous les cas, `PHONE_UNAVAILABLE` n'est rendu qu'à la confirmation (bon code, numéro pris). Le
    test « numéro d'un autre compte → 409 » se joue donc à la confirmation ; ajoute un test qui prouve que la demande
    rend la même réponse pour un numéro libre et un numéro pris.
  - **WP06** : déposer une photo crée ou remet à jour la ligne `customer_profile` (`last_activity_at`,
    `anonymized_at = NULL`), sinon la photo échappe à la purge.
  - **WP09** : la purge traverse la RLS parce que le propriétaire de la fonction l'ignore (comme les `ops_*`,
    post-roles § 12c) ; ne pas « corriger », c'est consigné.
- **Droits réels (12/12/2026, rejet de WP07 cycle 1)** : tout test Jest du serveur tourne sous `cashless_app` sur base
  neuve (`reset-db`) ; un INSERT/UPDATE/DELETE direct sur une table où `post-roles.sql` ne donne pas le droit rend
  42501. Ne **jamais** corriger par GRANT sur la table (règle 1) : une fonction SECURITY DEFINER étroite dans `0127`,
  EXECUTE à `cashless_app` seul dans `post-roles.sql`, plus un test pgTAP qui échoue si le droit direct revient.
- **WP10 (12/12/2026, compte rendu de WP08)** : WP08 ajoute les actions d'audit `PROFILE_VIEWED` et
  `PROFILE_PHOTO_VIEWED` ; WP10 les ajoute à `apps/back-office/src/generated/audit-codes.ts` (par son générateur s'il
  existe) et aux messages `operator-audit` dans les cinq langues (fr, en, es, it, pt).
- **Batterie complète (12/12/2026)** : deux écarts passés entre les relectures, à vérifier par tout lot qui touche le
  contrat : (1) `npm run check -w @cashless/contracts` (types TypeScript **et Dart** : `npm run generate:dart -w
  @cashless/contracts` après tout changement d'`openapi.yaml`) ; (2) `node --test
  tools/contract-stability/x-roles/x-roles.test.mjs` et `node tools/contract-stability/x-roles/apply.mjs --check` :
  toute opération ajoutée entre dans `x-roles/roles.json` (source = ligne du contrôle réel), rôles dans l'ordre
  canonique de `ROLE_VALUES`.

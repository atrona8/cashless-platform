# Fiche commune — implémentation et relecture des lots (mission A, passerelle reportée en V2)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `passerelle-v2-01M8S54V` (`<M>` = `<R>/kitty-specs/passerelle-v2-01M8S54V`).
- **Branche** : planification et fusion sur `feat/passerelle-v2`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission passerelle-v2-01M8S54V
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md`, qui fait foi sur les noms. **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/passerelle-v2-01M8S54V-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord `bash <R>/docs/passation-A/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

La SPEC 2.0 (ADR-304, P10 ; ADR-307) reporte la passerelle locale en V2. On **garde tout le code** de la passerelle
(C-001) et on la désactive par des gardes :
- **Base** (WP01) : migration `0103`, interrupteur `gateway_v2_switch` **par prestataire**, fermé par défaut ;
  `register_edge_gateway`, `edge_grant_authority`, `edge_ack_handover` refusent par `CL070` quand il est fermé.
- **Contrat** (WP02) : opérations de la passerelle marquées `x-release: V2`, `422 GATEWAY_V2_ONLY` sur
  `requestDebitAuthorityChange`, `cash_topup_offline` marqué `deprecated` (gardé).
- **API** (WP03) : `CL070` → `422 GATEWAY_V2_ONLY` ; bascule vers `EDGE` refusée en amont, sans demande
  d'approbation.
- **Démarrage** (WP04) : processus `edge` de l'API et passerelle refusés en production ; `edge` refusé hors production
  tant qu'aucun interrupteur n'est ouvert.
- **CI** (WP05) : job `gateway-e2e` retiré, tests gardés et lançables à la main.
- **Documents** (WP06) : `sync_protocol.md`, `SPECIFICATION.md`, ADR-308, OP-N218, OP-N219, OP-N100 à N113 reclassés.

La recharge en espèces hors ligne est **déjà refusée** depuis la mission 7 (contrainte CL047,
`OFFLINE_NOT_ALLOWED` dans `offline-operation.processor.ts`) : aucun code à écrire, ne pas y toucher.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Seul écart accepté** : l'interrupteur de test (D1, ADR-308), ouvrable par le **propriétaire de la base** seul.
  Aucun rôle `cashless_*` ne peut écrire `gateway_v2_switch`. Toute autre façon d'ouvrir la garde est une faute
  bloquante.
- **Aucun faux en production** (règle 2) ; les tests de refus existants restent verts sans changement d'attente.
- **C-001** : aucun fichier, objet de base ni test de la passerelle supprimé. **C-002** : migrations nouvelles
  seulement ; jamais de `.sql` généré modifié (`tests_grand_livre_cashless.sql`, `scenario_reference_test.sql`,
  `schema_grand_livre_cashless.sql`). **Aucune migration ne nomme un rôle `cashless_*`** (droits : `post-roles.sql`).
- **C-005** : remboursements, espèces à rendre, guichet, moyen « Autre », droits du personnel : hors périmètre.
- **Sources** : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPECIFICATION > PRD. Dans la
  mission, `interfaces.md` fait foi.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus. **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan, jamais en tâche de fond) : sauvegarde, retire
  le contrôle, constate l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`, jamais à sa racine.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_wpXX`. Vérifie que `docker ps` montre `cashless-platform-pg17` ;
  sinon, arrête-toi et signale-le.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste (téléchargement refusé). Lanceur équivalent par `psql`, depuis la racine
  de la lane : `PGDATABASE=cashless_wpXX bash <R>/docs/passation-A/scripts/pgtap.sh` (toutes les suites, comme
  `test-pgtap.sh`) ou `… pgtap.sh tests/<f>.sql` (chemin relatif à `packages/ledger-sql`). Il échoue sur un
  `not ok`, une erreur SQL ou un plan non tenu. Référence du 02/12 : 94 suites vertes sur `main`. Faire `reset-db`
  avant pgTAP si Jest a tourné sur la base. Ne cherche pas à installer `pg_prove`.
- **Jest**, depuis `apps/api` de la lane, **dans le même appel Bash** :
  1. `export PGDATABASE=cashless_wpXX; source ../../tools/dev-db/env.sh; env | grep DATABASE_URL` : **toutes** les
     URL doivent viser ta base ;
  2. puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit`.
- **Interdits** : jamais de batterie complète, jamais de test en tâche de fond. Ne touche jamais à l'API partagée du
  porteur (ngrok, `exports/cashless-api`). Aucun `pkill`.
- **Instabilités connues** : `claim-code-order.spec.ts`, `auth-keys.spec.ts`, `transverse/migrate-lock.spec.ts`,
  `vendor-pin-bounds.spec.ts`, `tests_event_ledger.sql` 63-66.

## Fin d'implémentation

1. `npx eslint <tes fichiers TS>`, `npx prettier --check <tes fichiers>`, `npx tsc --noEmit -p apps/api/tsconfig.json`
   (et `-p apps/gateway/tsconfig.json` si tu touches la passerelle).
2. Dans la lane : `git add <tes fichiers>`, puis `git commit -m "feat(WPxx): …"`, message terminé par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission passerelle-v2-01M8S54V`.
4. `bash <R>/docs/passation-A/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission passerelle-v2-01M8S54V --note "…"`
   (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; retouches hors carte ; écarts (renforcent ou
   affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ; preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : un rôle `cashless_*` qui écrit `gateway_v2_switch` ou exécute une fonction d'écriture
  nouvelle ; une passerelle inscrite ou une autorité `EDGE` obtenue interrupteur fermé, par n'importe quelle enveloppe
  exécutable par un rôle applicatif ; l'interrupteur d'un prestataire qui ouvre la garde pour un autre ; une écriture
  (ligne, audit, demande d'approbation, époque) laissée par un refus ; un corps de fonction repris avec une différence
  autre que la garde (`diff` avec la dernière définition) ; un processus `edge` ou une passerelle qui démarre en
  production ; un `.sql` généré modifié ; une migration qui nomme un rôle ; un objet de la passerelle supprimé ; un
  test d'une autre mission dont l'attente a changé.
- **Gardes transverses à relancer** selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`,
  `tests_default_acl.sql`, suites `tests_edge_*.sql`, `apps/api/test/unit/production-guard.spec.ts`,
  `test/unit/processes.spec.ts`, `test/unit/errors/sqlstate-map.spec.ts`, `test/integration/transverse/errors.spec.ts`,
  `test/integration/debit-authority/`, `test/integration/edge/`, `node tools/contract-stability/check.mjs`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)
- **Analyse (02/12/2026, verdict `ready`, `85966e4d`)** :
  - **I1 (WP03, WP04, matrice)** : seule `requestDebitAuthorityChange` a un refus codé (`422 GATEWAY_V2_ONLY`). Les
    cinq opérations `/edge/*` n'en ont pas : leur preuve (SC-002) = refus de démarrer en production (WP04) + aucune
    passerelle inscriptible (WP01) + contrat marqué V2 (WP02). N'ajoute pas de refus HTTP sur ces routes.
  - **C1 (WP05, WP06)** : **décision du porteur du 02/12/2026** : le scan Trivy de l'image de la passerelle est retiré
    avec le job (image non livrée en V1). WP06 le consigne dans ADR-308, avec la mission V2 de la passerelle qui doit
    le rétablir (condition de levée : scan de l'image de nouveau en CI avant toute livraison de la passerelle).
  - **I3 (WP04)** : `interfaces.md` §2.3 fait foi (garde dans `serve`), pas le plan IC-03 (`main.edge.ts`).
  - **U1 (relecteur de WP04)** : vérifier la retouche hors carte de `edge-fixtures.ts` (prestataire dédié isolé).
- **WP05 approuvé (02/12/2026, lane-e `af1cc9b4`)**. Pour **WP06** : le retrait du scan Trivy est un écart accepté
  (règle 3) : ADR-308 **et** un point ouvert propre (**OP-N220**, à vérifier libre), risque « image de la passerelle
  non scannée tant qu'elle n'est pas livrée », levée « scan rétabli en CI avant toute livraison (mission V2) », test de
  borne = `apps/gateway/test/startup/ci-workflow.spec.ts` (règle « image ou Trivy présents sans décision ») ; report
  dans PROMPTS et PRD. Mineurs : `.github/CI.md` l. 157 dépasse 100 caractères (à laisser, fichier hors carte de WP06).
- **WP02 approuvé (02/12/2026, lane-b `a643457b`)**. Pour **WP03** : `GATEWAY_V2_ONLY` est dans le `ProblemCode`
  régénéré ; l'entrée `CL070` de `sqlstate-map.ts` est à toi. Pour **WP06** : ADR-308 cite les 16 pointeurs
  `ADDED_BY_A` (`contract-additions-9b.spec.ts`), la baseline (334 entrées admises) et D3/D5 ; noter que les missions
  suivantes qui touchent le contrat mettent à jour ces compteurs et `gateway-v2-strip.ts` ; le test de non-retrait
  compare à `main` par un SHA figé (`e47fd7d8`), à rafraîchir si `main` avance avant la fusion.
- **WP01 renvoyé (cycle 1, 02/12/2026)** : `cashless_app` pouvait créer un grand livre directement en `EDGE`
  (`INSERT INTO ledger`, droit du kit) → garde à l'insertion (`interfaces.md` §1.4 bis), dans 0103. Pour **WP06** :
  consigner dans ADR-308 ; ouvrir un point (**OP-N221**, à vérifier libre) sur le droit `INSERT` de `cashless_app` sur
  `ledger` (et autres tables du kit, `roles.sql`) : retrait à étudier hors mission, la garde ne couvrant que
  l'autorité. Fichier de retour : `<scratchpad>/wp01-relecture/review-feedback-1.md`.
- **WP03 approuvé (02/12/2026, lane-c `345d563c`)**. Pour **WP04** : `edge-fixtures.ts` a maintenant
  `openGatewayV2(owner, operatorId)` ; `seedEdgeWorld` ouvre l'interrupteur de chacun de ses prestataires (`a`/`b` et
  `x`). Le prestataire dédié au démarrage (§2.3) se crée **sans** `seedEdgeWorld`. Si `startEdge` est appelé avant tout
  `seedEdgeWorld` dans une suite, `gateway_v2_any_enabled()` doit déjà être vrai : c'est le rôle du prestataire dédié.
  Pour **WP06** : ADR-308 dit que le refus 422 est fait en amont dans le service (et en dernier rang par CL070), et que
  `src/http/messages.{en,fr}.json` ont reçu `GATEWAY_V2_ONLY`. Limite à noter : un refus déplacé après les effets
  serait masqué par l'annulation de la transaction ; seul le test du détail protège l'ordre.
- **WP04 renvoyé (cycle 1, 02/12/2026)** : câblage de `assertRuntimeSafe` de la passerelle plus prouvé (contrôles
  devenus des appels de fonctions de règle) ; mock de la garde V2 sans preuve de non-neutralisation. Pour **WP06** :
  ADR-308 consigne que la passerelle est entièrement V2 (`request`, `enroll`, `migrate` refusés en production), le
  prestataire dédié de `startEdge`, et la limite des `jest.mock` de la garde V2 dans les tests de démarrage.
- **Constat hors lot, orchestrateur (relecture WP04)** : `test/integration/edge/sync/sync-pack-verified-bound.spec.ts`
  (OP-N122, 2000 ventes, ~22 min) a échoué sur `cashless_rv04` ; fichier non touché par la mission. À rejouer seul
  sur `main` avant la PR pour trancher (instabilité de durée ou régression).
- **Orchestrateur (02/12/2026)** : le `main` local est périmé (`e47fd7d8`, 27/11) ; `origin/main` = `a9e9e3dc` (PR #31),
  base réelle de la mission. Le test de non-retrait de WP02 (`contract-gateway-v2.spec.ts`) compare donc à un `main`
  antérieur aux PR #33 et #31 : à repointer sur `a9e9e3dc` avant la PR (correction de l'orchestrateur, relecture
  courte). Toute comparaison « à main » se fait contre `origin/main`.
- **WP04 approuvé (cycle 2, 02/12/2026, lane-d `4ee86879`)**. `sync-pack-verified-bound.spec.ts` rejoué seul :
  vert sur `origin/main` (69 s) et sur la lane-d, avec WP01, WP03 et WP04 (70 s). L'échec de la relecture (1322 s)
  venait de la charge ; suite à ajouter aux instabilités connues sous charge.
- **Orchestrateur, SHA figé de WP02 (02/12/2026) : pas de correction.** Entre `e47fd7d8` et `a9e9e3dc`, le contrat ne
  gagne que 9 lignes (12b-2), déjà gardées par `device-keys-503.spec.ts` ; un SHA figé est la convention des suites du
  contrat (`contract-additions-9b.spec.ts` : `b537c16d`). Repointer rouvrirait WP02 après approbation pour un gain nul.
  ADR-308 le mentionne comme limite.

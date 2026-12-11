# Fiche commune — implémentation et relecture des lots (mission C, guichet : moyen « Autre » et fermeture par moyen)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `guichet-deux-detenteurs-01M9K9KD` (`<M>` = `<R>/kitty-specs/guichet-deux-detenteurs-01M9K9KD`).
- **Branche** : planification et fusion sur `feat/guichet-deux-detenteurs`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission guichet-deux-detenteurs-01M9K9KD
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md`, qui **fait foi** sur les noms, codes, messages, chemins et la répartition des
   fichiers communs (§3.2). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/guichet-deux-detenteurs-01M9K9KD-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord, **depuis la racine du dépôt**,
   `bash <R>/docs/passation-C/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

Décisions du porteur du 11/12/2026 (ADR-351, ADR-352) : en modèle `PLATFORM` (ADR-313, mission J), le guichet vend des
UV payées **hors du système** (moyen « Autre » : Wave, Orange Money, carte sur TPE, virement, divers) sur les comptes
du détenteur du guichet. `createDeskTopup` (moyens `CASH`, `OTHER`) **remplace** `createCashTopup` (retirée du contrat,
changement en masse : `<M>/occurrence_map.yaml`). L'achat écrit `TOPUP_OTHER` (`A-AUTRE-<moyen>` → `C-CONVERSION` →
`L-WAL-P`), **en ligne seulement** ; au-delà du seuil de preuve (10 000) : photo du reçu ou 4 derniers caractères de
la référence ; au-delà du seuil du superviseur (50 000) : `X-Approval-Token` d'un superviseur distinct du caissier.
Le caissier déclare chaque moyen **au comptage, à l'aveugle** ; `CASH_CLOSE` met espèces et totaux « Autre » sur
`A-TRANSIT` (une seule dette du guichet, soldée par le dépôt existant, inchangé en droits). Relevés des comptes « Autre »
rapprochés par l'existant ; lecture des achats sans ligne ; perte confirmée à deux (`ADJUSTMENT`). Photo chiffrée en
base (`RECEIPT_KEYRING`), lisible par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` seulement, effacée 90 jours après le
rapprochement. Les grands livres `LEGACY` ne changent pas ; ni `A-DETENTEUR`, ni G9, ni compensation.

- **Base** : WP01 (`0123`) → WP02 (`0124`) → WP03 (`0125`, droits de toute la mission dans `post-roles.sql`).
- **Contrat** : WP04, en parallèle de la base.
- **Serveur** : WP06 (coffre des photos) → WP05 (achat du guichet) → WP07 (comptage et fermeture), WP08 (écarts et
  perte) ; WP09 (passerelle et balayages).
- **Back-office** : WP10. **Documents** : WP11.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Écarts déjà acceptés** : **OP-N236** (concentration des fonds, mission J), **OP-N324** (clé des photos dans la
  configuration du processus). Aucun autre. La production reste fermée (OP-B3).
- **Aucun faux en production** (règle 2) ; les tests existants restent verts **sans changement d'attente**, sauf le
  renommage de `createCashTopup` (occurrence map) ; le modèle `LEGACY` ne change pas d'un octet.
- Migrations nouvelles seulement ; jamais de `.sql` généré modifié (`tests_grand_livre_cashless.sql`,
  `scenario_reference_test.sql`, `schema_grand_livre_cashless.sql`). **Aucune migration ne nomme un rôle
  `cashless_*`** (droits : `post-roles.sql`, WP03 seul).
- **Codes d'erreur** : CL078 à CL082 seulement (`interfaces.md` §1.5).
- Chaque règle nouvelle entre par **un test qui échoue avant le code**.
- **Sources** : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPECIFICATION > PRD. Dans la
  mission, `interfaces.md` fait foi.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus (SQL nouveau compris). **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan, jamais en tâche de fond) : sauvegarde, retire
  le contrôle, constate l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Photo** : jamais dans un journal, une réponse d'erreur, un message de commit ni un fichier de test en clair hors
  des fixtures minuscules générées (PNG 1×1).
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`, jamais à sa racine.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_wpXX` (relecture : `cashless_rvXX`). Vérifie que `docker ps` montre
  `cashless-platform-pg17` ; sinon, arrête-toi et signale-le.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste. Lanceur par `psql`, depuis la racine de la lane :
  `PGDATABASE=cashless_wpXX bash <R>/docs/passation-C/scripts/pgtap.sh` (toutes les suites) ou
  `… pgtap.sh tests/<f>.sql` (chemin relatif à `packages/ledger-sql`). Il échoue sur un `not ok`, une erreur SQL ou un
  plan non tenu. `reset-db` avant pgTAP si Jest a tourné sur la base. Ne cherche pas à installer `pg_prove`.
- **Jest**, depuis `apps/api` de la lane, **dans le même appel Bash** :
  1. `export PGDATABASE=cashless_wpXX; source ../../tools/dev-db/env.sh; env | grep DATABASE_URL` : **toutes** les
     URL doivent viser ta base ;
  2. puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit`.
- **Mode accéléré** (décision du porteur du 02/12/2026) : seulement les tests ciblés de ton lot ; la batterie complète
  est lancée une fois par l'orchestrateur avant la PR. **Interdits** : jamais de batterie complète, jamais de test en
  tâche de fond. Ne touche jamais à l'API partagée du porteur (ngrok, `exports/cashless-api`). Aucun `pkill`.
- **Instabilités connues** : `claim-code-order.spec.ts`, `auth-keys.spec.ts`, `transverse/migrate-lock.spec.ts`,
  `vendor-pin-bounds.spec.ts`, `tests_event_ledger.sql` 63-66, `sync-pack-verified-bound.spec.ts` sous charge.

## Fin d'implémentation

1. `npx eslint <tes fichiers TS>`, `npx prettier --check <tes fichiers>`, `npx tsc --noEmit -p apps/api/tsconfig.json`
   (et `-p apps/gateway/tsconfig.json` si tu touches la passerelle).
2. Dans la lane : `git add <tes fichiers>` (et `git rm` des fichiers supprimés), puis
   `git commit -m "feat(WPxx): …"`, message terminé par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
   Jamais de push. WP04 : le message contient aussi la ligne `Décision du porteur : 11/12/2026 ADR-351`.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission guichet-deux-detenteurs-01M9K9KD`.
4. `bash <R>/docs/passation-C/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission guichet-deux-detenteurs-01M9K9KD
   --note "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; fichiers supprimés ; retouches hors carte ; écarts
   (renforcent ou affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ;
   preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : voir la section « Relecture : à tenter de casser (mission J) » ci-dessous.
- **Gardes transverses à relancer** selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`,
  `tests_default_acl.sql`, `tests_platform_ledger.sql`, `tests_conversion_guard.sql`,
  `tests_platform_views_payout.sql`, `tests_desk_other_payment.sql`, `tests_cash_close_by_method.sql`,
  `tests_receipts_gaps_loss.sql`, suites `tests_edge_*.sql`,
  `apps/api/test/unit/errors/sqlstate-map.spec.ts`, `test/integration/transverse/errors.spec.ts`,
  `node tools/contract-stability/check.mjs`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Relecture : à tenter de casser (mission C)

Un achat « Autre » écrit sur un grand livre `LEGACY`, hors ligne, par la passerelle ou sans session ouverte de
l'auteur ; une UV « Autre » sans débit d'`A-AUTRE-*` ; un achat au-dessus d'un seuil accepté sans preuve ou sans
superviseur, ou validé par le caissier lui-même, ou avec un jeton rejoué, ou un jeton d'une autre requête ; un seuil
relevé au-dessus du plafond du prestataire ; une session fermée sans déclaration d'un moyen utilisé ; un comptage qui
révèle le théorique au caissier ; un `CASH_CLOSE` dont la dette ne vaut pas compté + déclarés ; une dette « Autre »
qui laisse passer `SETTLING` ; un dépôt au-delà de la dette ; une perte écrite par une seule personne, deux fois, sur
un achat rapproché, ou au-delà de la dette ; une photo lisible par un caissier, un superviseur, un autre prestataire,
ou après l'effacement ; une photo dans un journal ; un démarrage en production sans `RECEIPT_KEYRING` ; un fichier
non JPEG/PNG ou de plus de 2 Mio accepté ; `createCashTopup` encore servie ; un corps de fonction repris avec une
différence non annoncée ; un `.sql` généré modifié ; une migration qui nomme un rôle.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Analyse (11/12/2026, `analysis-report.md`, verdict « prêt »)** :
  - **R1** (WP06) : `read_receipt_photo` ne vérifie pas le rôle : test de borne côté API obligatoire (CASHIER,
    SUPERVISOR, MERCHANT_ADMIN, autre prestataire : 403 ou 404, jamais d'octet de photo).
  - **R2** (WP03) : prouver par pgTAP, sous `cashless_maint`, que `purge_receipt_photos` efface à travers la RLS
    forcée ; sinon s'arrêter et le signaler (aucun contournement).
  - **L2** (WP06) : intervalle du travail d'effacement par défaut 3 600 s (NFR-004 : au plus 24 h après l'échéance).
  - **I1, I2, L1** (WP11) : aligner `plan.md` et `data-model.md` sur `interfaces.md` (trois migrations, clé
    `(cash_session_id, count_no)`, `receipt_photo.operator_id`) ; préciser C-004 (aucun droit du dépôt élargi). WP11
    possède pour cela `kitty-specs/guichet-deux-detenteurs-01M9K9KD/{plan.md,data-model.md,spec.md}` en retouche hors
    carte, à lister dans sa note.
  - **I3** (WP11) : la SPEC 2.0 cible suit `interfaces.md` (CL078, 409), contradiction signalée au porteur.

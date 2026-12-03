# Fiche commune — implémentation et relecture des lots (mission J, conversion en UV sur un compte de la plateforme)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `conversion-uv-01M8VE70` (`<M>` = `<R>/kitty-specs/conversion-uv-01M8VE70`).
- **Branche** : planification et fusion sur `feat/conversion-uv`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission conversion-uv-01M8VE70
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md`, qui **fait foi** sur les noms, messages, chemins et la répartition des fichiers
   communs (§2.3). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/conversion-uv-01M8VE70-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord, **depuis la racine du dépôt**,
   `bash <R>/docs/passation-J/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

Décision du porteur (02/12 et 03/12/2026, ADR-313) : pour tout grand livre d'événement ouvert après la migration 0106
(`ledger.funds_model = 'PLATFORM'`), **la plateforme** est l'émetteur des UV et la titulaire des comptes d'argent
(`A-BANQUE`, `A-PSP-*`). Chaque achat d'UV passe par le compte de passage `C-CONVERSION` : l'argent entre, puis il est
converti en UV (1 UV = 1 FCFA), dans la même transaction. Le **détenteur du guichet** est titulaire de `A-CAISSE-*` et
`A-TRANSIT` : leur solde est sa **dette** envers la plateforme ; le dépôt (`CASH_DEPOSIT`) la solde ; le passage en
`SETTLING` est refusé tant qu'elle reste (`DESK_DEBT_OPEN`) ; après 15 jours, deux `PLATFORM_ADMIN` la passent en
créance sur le prestataire (`DESK_DEBT_TO_OPERATOR`). Les droits des commerçants, de l'organisateur et du prestataire
forment **un seul versement au prestataire** ; la redevance de la plateforme reste à part. Les grands livres anciens
(`LEGACY`) ne changent pas.

- **Base** : WP01 (`0106`, modèle) → WP02 (`0107`, garde, type, action, condition) → WP03 (`0108`, vues, versement
  unique, droits).
- **Contrat** : WP04 (ajouts, retrait d'`issuer`, baseline), en parallèle de la base.
- **Serveur** : WP05 (moteur, achats d'UV) → WP06 (dette du guichet) et WP07 (versement unique) → WP08 (événement,
  PSP, lectures de la plateforme, export).
- **Démo** : WP09. **Documents** : WP10.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Écart déjà accepté** : **OP-N236** (concentration des fonds chez la plateforme). Aucun autre. La production reste
  fermée (OP-B3).
- **Aucun faux en production** (règle 2) ; les tests existants restent verts **sans changement d'attente** : le
  modèle `LEGACY` ne change pas d'un octet.
- Migrations nouvelles seulement ; jamais de `.sql` généré modifié (`tests_grand_livre_cashless.sql`,
  `scenario_reference_test.sql`, `schema_grand_livre_cashless.sql`). **Aucune migration ne nomme un rôle
  `cashless_*`** (droits : `post-roles.sql`, WP03 seul).
- **Aucun SQLSTATE nouveau** (codes de `interfaces.md` §1.4) ; jamais `CL065` à `CL070`.
- Chaque règle nouvelle entre par **un test qui échoue avant le code**.
- **Sources** : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPECIFICATION > PRD. Dans la
  mission, `interfaces.md` fait foi.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus (SQL nouveau compris). **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan, jamais en tâche de fond) : sauvegarde, retire
  le contrôle, constate l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`, jamais à sa racine.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_wpXX` (relecture : `cashless_rvXX`). Vérifie que `docker ps` montre
  `cashless-platform-pg17` ; sinon, arrête-toi et signale-le.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste. Lanceur par `psql`, depuis la racine de la lane :
  `PGDATABASE=cashless_wpXX bash <R>/docs/passation-J/scripts/pgtap.sh` (toutes les suites) ou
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
   Jamais de push. WP04 : le message contient aussi la ligne `Décision du porteur : 03/12/2026 ADR-313`.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission conversion-uv-01M8VE70`.
4. `bash <R>/docs/passation-J/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission conversion-uv-01M8VE70
   --note "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; fichiers supprimés ; retouches hors carte ; écarts
   (renforcent ou affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ;
   preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : voir la section « Relecture : à tenter de casser (mission J) » ci-dessous.
- **Gardes transverses à relancer** selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`,
  `tests_default_acl.sql`, `tests_platform_ledger.sql`, `tests_conversion_guard.sql`,
  `tests_platform_views_payout.sql`, suites `tests_edge_*.sql`,
  `apps/api/test/unit/errors/sqlstate-map.spec.ts`, `test/integration/transverse/errors.spec.ts`,
  `node tools/contract-stability/check.mjs`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Relecture : à tenter de casser (mission J)

Une UV émise sans argent dans la même transaction ; un `C-CONVERSION` non soldé accepté ; un grand livre `LEGACY` dont
le comportement change ; une transaction qui touche deux grands livres ; un passage en `SETTLING` accepté avec une
dette ; un dépôt qui émet des UV ; un passage en créance avant le délai, par une seule personne ou par une personne
hors `PLATFORM_ADMIN` ; un versement en `PLATFORM` à un commerçant ou à l'organisateur ; un versement au prestataire
dont les lignes ne soldent pas exactement les droits ; une configuration PSP au titulaire plateforme créée par un
non-`PLATFORM_ADMIN` ; une vue lisible par un prestataire pour un autre ; un corps de fonction repris avec une
différence non annoncée ; un `.sql` généré modifié ; une migration qui nomme un rôle.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Analyse (03/12/2026, `analysis-report.md`, verdict « prêt »)** :
  - **U2** (WP02) : la garde 3 (type interdit sur `C-CONVERSION`) s'évalue sur `p_lines` (déjà en mémoire), **sans
    requête** de plus, pour ne pas ralentir les paiements `PLATFORM` (NFR-002). Les gardes 1 et 2 ne tournent que pour
    `TOPUP`, `TOPUP_CASH`, `REVERSAL`.
  - **L2** (WP03) : `create_payout_batch` construit lui-même les lignes `PAYOUT_INITIATED` (`v_lines`, `M/0085`) :
    la branche `PLATFORM` les construit aussi en SQL.
  - **L1** (WP06) : la réponse de `getDeskDebt` sur un grand livre `LEGACY` est celle du contrat de WP04.
  - **I1, I2, U1, I3** (WP10) : aligner `data-model.md` et `contracts/database-changes.md` sur `interfaces.md` (E1, E2,
    E7) ; amender la spec : US4 (formule du versement = somme des droits nets, précision 3), cas limite « devise
    différente » (une position par devise, aucun refus), SC-001 (« événements du modèle plateforme »). WP10 possède
    pour cela `kitty-specs/conversion-uv-01M8VE70/{spec.md,data-model.md,contracts/database-changes.md}` en retouche
    hors carte, à lister dans sa note.

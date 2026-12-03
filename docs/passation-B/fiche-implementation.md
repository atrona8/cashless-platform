# Fiche commune — implémentation et relecture des lots (mission B, retrait des remboursements de solde)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `retrait-remboursements-01M8VDPK` (`<M>` = `<R>/kitty-specs/retrait-remboursements-01M8VDPK`).
- **Branche** : planification et fusion sur `feat/retrait-remboursements`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission retrait-remboursements-01M8VDPK
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md`, qui fait foi sur les noms, l'ordre et la répartition des fichiers communs (§8).
   **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/retrait-remboursements-01M8VDPK-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

La SPEC 2.0 (ADR-302, ADR-307) retire **tout remboursement de solde** : l'argent chargé sur un bracelet ne ressort plus
vers le festivalier. Le reste non dépensé devient de la casse, définitive (décision du directeur : « le montant d'un
bracelet non utilisé à la fin reste chez nous », SPEC 2.0 §7.9). La **caution** n'est pas touchée (C-004).

- **Base, gardes** (WP01, `0104`) : `WALLET_REFUND` et `BREAKAGE_REVERSAL` refusés par `CL001` ; grand livre `LOCKED`
  fermé à toute écriture (`CL003`, plus d'exception) ; contestation tardive refusée sans écriture ; listes fermées en
  `NOT VALID` ; cycle `SETTLING → CLOSED`, casse en première étape du règlement.
- **Base, suppressions** (WP02, `0105`) : `refund_request`, espèces dues, `L-ESP-A-RENDRE` supprimés ; comptes de
  casse sans négatif ; droits retirés de `post-roles.sql` ; inventaire NFR-002.
- **Scénario** (WP03) : référence et générateurs sans remboursement.
- **Serveur** (WP04 → WP05 → WP06 → WP07) : modules retirés ; guichet de retour (caution, crédits offerts, casse,
  restitution à solde nul) ; recharge au-delà du plafond refusée sans découpage ; clôture sans fenêtre de
  remboursement ; matrices et inventaire.
- **Contrat** (WP08, WP09) : `check.mjs` admet un retrait épinglé ; 13 opérations et leurs schémas retirés.
- **Documents** (WP10) : SPECIFICATION, points ouverts, ADR-309, note aux équipes.

Stratégie « garde sur l'historique » (D2) : les valeurs de liste et colonnes restent (données passées lisibles), les
nouvelles écritures sont refusées ; fonctions, routes et table `refund_request` partent.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Écarts déjà acceptés** (ADR-309) : **OP-N222** — une contestation carte arrivée après verrouillage n'est écrite
  nulle part jusqu'à la mission H (refus `CL003`, webhook brut gardé) ; **OP-N223** — le découpage d'une recharge de
  la passerelle V2 (`edge_counter_op`) échoue désormais (passerelle désactivée, mission A). Aucun autre.
- **Aucun faux en production** (règle 2) ; les tests de refus existants restent verts sans changement d'attente,
  sauf ceux du domaine retiré (C-006).
- **C-001** : pas de reprise de données. **C-002** : migrations nouvelles seulement ; jamais de `.sql` généré modifié
  (`tests_grand_livre_cashless.sql`, `scenario_reference_test.sql`, `schema_grand_livre_cashless.sql`) : on modifie
  `scenario_reference.json`, `gen_golden.py`, `gen_tests.py`. **Aucune migration ne nomme un rôle `cashless_*`**
  (droits : `post-roles.sql`, WP02 seul).
- **C-003** : aucun SQLSTATE nouveau (codes réutilisés : `CL001`, `CL003`, `CL007`, `CL008`, `CL018`, `CL019`, `CL020`,
  `CL047`) ; jamais `CL065` à `CL070`.
- **C-004** : caution (`deposit_policy`, `refundDeposit`, `refund_deposit_by`), passage en `RETIRED`,
  `cash_refund_single_max` : hors périmètre, inchangés.
- **C-005** : **aucun ajout au contrat**, retraits seulement.
- **C-006** : les tests d'un domaine retiré partent avec son code ; chaque refus nouveau entre par un test qui échoue
  avant le code.
- **Sources** : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPECIFICATION > PRD. Dans la
  mission, `interfaces.md` fait foi.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus. **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan, jamais en tâche de fond) : sauvegarde, retire
  le contrôle, constate l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Suppression** : avant de supprimer un fichier ou une fonction, `grep` de ses usages dans tout le dépôt ; un usage
  hors de ton lot se signale, il ne se corrige pas en silence.
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`, jamais à sa racine.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_wpXX` (relecture : `cashless_rvXX`). Vérifie que `docker ps` montre
  `cashless-platform-pg17` ; sinon, arrête-toi et signale-le.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste. Lanceur par `psql`, depuis la racine de la lane :
  `PGDATABASE=cashless_wpXX bash <R>/docs/passation-B/scripts/pgtap.sh` (toutes les suites) ou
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
   Jamais de push. WP09 : le message contient aussi la ligne `Décision du porteur : 01/12/2026 (ADR-307)`.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission retrait-remboursements-01M8VDPK`.
4. `bash <R>/docs/passation-B/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission retrait-remboursements-01M8VDPK
   --note "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; fichiers supprimés ; retouches hors carte ; écarts
   (renforcent ou affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ;
   preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : une écriture `WALLET_REFUND` ou `BREAKAGE_REVERSAL` acceptée par un chemin quelconque ; une
  écriture acceptée sur un grand livre `LOCKED` ; une contestation tardive qui laisse une anomalie, une écriture ou
  une demande d'approbation ; une fonction exécutable par un rôle `cashless_*` qui sort de l'argent d'un solde vers un
  festivalier (NFR-002) ; une route de remboursement encore servie ; une restitution qui rend autre chose que la
  caution, ou qui restitue avant la casse ; une casse sans clé idempotente ou qui fait passer un compte de casse en
  négatif ; une recharge au-delà du plafond qui écrit quelque chose ; un corps de fonction repris avec une
  différence autre que celle annoncée (`diff` avec la dernière définition) ; un `.sql` généré modifié ; une
  migration qui nomme un rôle ; un ajout au contrat ; un test d'un autre domaine supprimé ou dont l'attente a changé.
- **Gardes transverses à relancer** selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`,
  `tests_default_acl.sql`, `tests_refund_removal.sql`, `tests_refund_drops.sql`, suites `tests_edge_*.sql`,
  `apps/api/test/unit/errors/sqlstate-map.spec.ts`, `test/integration/transverse/errors.spec.ts`,
  `node tools/contract-stability/check.mjs`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Analyse (02/12/2026, `analysis-report.md`, verdict « prêt »)** :
  - **U1** (WP01) : le cas limite « lot hors ligne portant une opération retirée » doit avoir un cas dans
    `tests_refund_removal.sql` (écriture `WALLET_REFUND` ou `BREAKAGE_REVERSAL` avec une source hors ligne : `CL001`).
    Le relecteur de WP01 le vérifie.
  - **I1** : les migrations sont `0104_refund_guards.sql` (WP01) et `0105_refund_drops.sql` (WP02), selon
    `interfaces.md` ; le nom `0104_refund_removal.sql` du plan est périmé.
  - **U2** (WP02, WP10) : FR-008 vaut pour les comptes de casse créés après la migration (C-001).
- **WP01 → WP02 (02/12/2026)** : `0104` retire `CASH_TOPUP_OVER_LIMIT` de `anomaly_kind_check` alors que
  `open_cash_due_anomaly` l'écrit encore ; `tests_cash_sessions` (l. 537), `tests_edge_counter_ops` (86-91) et
  `tests_edge_fixes` (11-16) sont rouges jusqu'à WP02, qui les possède et les aligne. Rouges attendus aussi :
  `tests_grand_livre_cashless.sql`, `scenario_reference_test.sql` (WP03).
- **Relectures WP01 et WP08 (02/12/2026, approuvés)** :
  - WP02 : `tests_refund_requests` (cas 59, `REFUND_HOLDER`), `tests_refund_transitions`
    (`approval_request_action_check`) et `tests_replace_cash_due` (`anomaly_kind_check`) sont rouges depuis `0104` ;
    ils sont à WP02 (supprimer ou réduire), comme `tests_cash_sessions`, `tests_edge_counter_ops`, `tests_edge_fixes`.
  - SQL : les lignes **nouvelles** de plus de 100 caractères sont à éviter (WP01 en a laissé, réserve consignée).
  - WP09 : `check.mjs` refuse un retrait dont le dernier segment est numérique (`/responses/200`) : retirer des
    opérations entières ; l'ADR cité doit avoir un titre `## ADR-307 ` (espace final) dans `docs/DECISIONS_ADR.md`.
- **WP02 (02/12/2026, en relecture)** :
  - WP10 : **OP-N223 est plus large qu'annoncé** : `edge_counter_op` (0070) exige encore `L-ESP-A-RENDRE` ; dans un
    grand livre ouvert après `0105`, elle refuse **tout** `TOPUP_CASH` `EDGE_SYNC` (`ACCOUNT_MISSING`), pas seulement
    le découpage. Refus fermé, passerelle désactivée (mission A) ; à écrire dans OP-N223 et ADR-309.
  - WP10 : anomalies historiques `CASH_TOPUP_OVER_LIMIT` encore ouvertes : plus de garde de fermeture, et
    `release_media` refuse tant qu'elles sont `OPEN` (sans objet sans reprise de données, C-001) : à consigner.
  - Lots suivants : `align-lane.sh <lettre>` se lance **depuis la racine du dépôt**, pas depuis la lane.
- **WP04 (02/12/2026, en relecture)** — usages hors lot laissés aux lots suivants :
  - WP05 : `audit.service.ts` (types d'audit), `partial-refund.service.ts` (utilise `REFUND_NOT_ALLOWED`, message retiré).
  - WP07 : `isolation-9b.spec.ts` (lit `refund_request`, cas `/refund-requests`, `late-adjustments`).
  - WP09 : `contract-additions-9b.spec.ts`, `x-roles/roles.json`, `contract-baseline.json`,
    `tools/export/files/exemple-app-festivalier.mjs` (`/me/refund-requests`) ; **lever les filtres « levé par WP09 »**
    de `me.spec.ts`, `me-10a.spec.ts` (`Wallet.refund`) et `sqlstate-map.spec.ts` (4 `ProblemCode` retirés).
  - WP10 : contestation sur grand livre `LOCKED` : événement du webhook en `RETRY`, **5 reprises puis abandon**
    (`exhausted`, journal ERREUR `psp.event.retry_exhausted`, alarme 3), aucune écriture : à écrire dans OP-N222.
- **Relecture WP04 (02/12/2026, approuvé)** : WP06 vérifie `concurrency.spec.ts` (3 cas de clôture en 409
  `CLOSING_CONDITION_NOT_MET`) : régression de clôture à corriger dans WP06, ou rouge antérieur à prouver.
  WP05 : `partial-refund.controller` (route `partial-cash-refunds`) encore enregistrée.
- **WP05 (02/12/2026, en relecture)** — usages hors lot laissés aux lots suivants :
  - WP06 : `REFUND_WINDOW` dans `closing-world.ts`, `statements-world.ts`, `closing-journey.spec.ts`, `commands.ts`
    (6 erreurs `tsc`) ; `closing/calculators/breakage.ts` (`CUSTOMER_CASH_DUE`, `cashDue`),
    `operator-fee-regularization.ts` (`WALLET_REFUND`), `remaining-balances.service.ts` (`cash_due`) ;
    `events/events.controller.ts`, `events/status/status.service.ts` (`REFUND_WINDOW`).
  - WP07 : `refundCashDue`/`refundPartialCash` dans `onsite.spec.ts`, `identity-journey.spec.ts`,
    `media-isolation.spec.ts`, `x-roles-cases/media.cases.ts` ; `device-auth-matrix`, `device-isolation`,
    `media-port-swap`, `topup-journey` ; `isolation-9b.spec.ts` ; `debit-authority/debit-cases.ts` (`releaseMedia`).
  - WP09 : route `cash-due-refunds` et `refundPartialCash` (`roles.json`, `contract-baseline.json`, `openapi.yaml`) ;
    `balance_refund_transaction_id` de `MediaReleaseResponse`.
- **Relecture WP05 (02/12/2026, approuvé)** : relecteur de WP06, vérifier `DEPOSIT_FORFEITED` passé en `SETTLING`
  (clés `closing:…`) dans `status-matrix.ts` par WP05 hors carte : conforme au cycle, pas un élargissement attendu.
  Point soumis au porteur : un appel de restitution **sans corps** passe désormais le solde en casse (avant :
  409 `BALANCE_OUTSTANDING`) ; rien ne vérifie côté serveur que le terminal a affiché les UV perdues.
  **Décision du porteur (02/12/2026) : garder tel quel** (l'appel vaut confirmation, IC-04). WP10 : point ouvert
  nouveau (risque : terminal ancien ou erreur de manipulation → solde passé en casse sans confirmation vérifiée par le
  serveur ; décision du porteur ; mission qui peut le lever : D) et section dédiée dans la note aux équipes du terminal
  (afficher les UV perdues avant l'appel ; ne plus envoyer `settle_balance`).
- **WP06 (02/12/2026, en relecture)** :
  - WP09 : lever le filtre « levé par WP09 » de `unit/configuration/settings-catalog.spec.ts` ; retirer du contrat
    `Event.refund_deadline`, `refund_deadline_source`, `refund_new_number_*`, `JurisdictionProfile.late_claim_years`
    (le serveur ne les émet plus).
  - WP10 : `ledger/builders/closing/fees.ts` garde la variante `regularization` sans appelant (code mort à retirer ou
    à consigner) ; commentaire `ledger/status-matrix.ts` l. 5 cite encore `REFUND_WINDOW`.
  - Comportement : `refund_deadline` ignoré à la création d'un événement (champs inconnus ignorés), refusé en 400 à
    la modification.
  - Lanes : `merge-deps.sh` ne suit que `lanes.json` ; une lane serveur qui a besoin du scénario fusionne aussi
    lane-c (`merge-deps.sh <lettre> c`).
- **Relecture WP06 (02/12/2026, approuvé)** :
  - WP10 : `consignation.spec.ts` rouge : des tests cités dans `POINTS_OUVERTS.md` et `DECISIONS_ADR.md` (fiches 9a,
    9b, 9c) n'existent plus ; retirer ou remplacer ces citations, puis relancer `consignation.spec.ts`.
  - WP10 : commentaire de `closing/calculators/breakage.ts` (« `OPERATOR` traité comme `ORGANIZER` ») contredit le
    constructeur, qui verse tout à `OPE_CASSE` ; antérieur à la mission : à signaler dans les points ouverts.
  - WP07 : `isolation-9b.spec.ts` rouge (relation `refund_request` absente), comme prévu.
- **WP07 (02/12/2026, en relecture)** — rouges jusqu'au retrait du contrat, **à relancer par WP09** :
  `media-isolation.spec.ts` (4 tests : décompte 46/50 et opérations retirées encore au contrat),
  `topup-isolation.spec.ts` (1 test : `requestLateChargeback`) ; WP09 met aussi à jour
  `debit-authority/debit-paths-refused.spec.ts` (l. ~197-205, opérations retirées) et `contract-additions-9b.spec.ts`.
- **Relecture WP07 (02/12/2026, approuvé)** :
  - WP10 : **limite de l'inventaire NFR-002** à consigner (point ouvert) : il détecte les 9 chemins listés et le
    littéral `WALLET_REFUND` dans `prosrc`, pas une route au nom neutre (`wallet/payout-to-customer`) ni une fonction
    qui construit le type dynamiquement (`'WALLET_'||'REFUND'`). La garde réelle reste `CL001` de `post_transaction`.
  - WP09 : `x-roles-matrix` (lancé avec `--testPathIgnorePatterns=/node_modules/`) rouge sur les 13 opérations
    retirées encore au contrat ; à relancer avec `media-isolation` et `topup-isolation`.
- **WP09 (02/12/2026, en relecture)** — pour WP10 :
  - Note aux équipes : la liste des retraits est dans le compte rendu de WP09 (13 opérations, 11 schémas,
    `RefundRequestId`, étiquette « Remboursements », champs et valeurs d'enum) ; les 9 opérations de versements passent
    à `tags: []` ; les clients cessent d'envoyer `settle_balance` et de lire `Wallet.refund`,
    `balance_refund_transaction_id`, `RemainingBalances.cash_due_total`.
  - Restes non listés dans `api-changes.md`, laissés au contrat : étiquette « App client » (« remboursement »),
    texte de `personal_phone`, `PER_REFUND` (règle de frais), `NET_OF_REFUNDS` (`operator_fee_basis`) : à consigner.
  - `DECISIONS_ADR.md` : ajouter une ligne ADR-307 au format attendu par `check-baseline-decision.mjs`
    (`<date> ADR-n`, sans parenthèses).

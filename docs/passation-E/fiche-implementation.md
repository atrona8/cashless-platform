# Fiche commune — implémentation et relecture des lots (mission E, personnel et droits)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `personnel-droits-01M9R1ES` (`<M>` = `<R>/kitty-specs/personnel-droits-01M9R1ES`).
- **Branche** : planification et fusion sur `feat/personnel-droits`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission personnel-droits-01M9R1ES
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md`, qui **fait foi** sur les noms, codes, messages, chemins, rôles et la répartition des
   fichiers communs (§0 à §7). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/personnel-droits-01M9R1ES-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord, **depuis la racine du dépôt**,
   `bash <R>/docs/passation-E/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

Décisions du porteur du 13/12/2026 (4 au specify, 11 au plan : `<M>/decisions/`). Deux chantiers :

1. **« Qui gère qui »** (SPEC 2.0 §3.2). `PLATFORM_ADMIN` → `OPERATOR_ADMIN` ; `OPERATOR_ADMIN` → `OPERATOR_ADMIN`,
   `ORGANIZER_ADMIN`, `PERSONALIZER` ; `ORGANIZER_ADMIN` → `SUPERVISOR` et `CASHIER` (portée `EVENT` seule),
   `MERCHANT_ADMIN`, vendeurs d'un commerçant interne ; `MERCHANT_ADMIN` → `MERCHANT_ADMIN`, vendeurs de son commerçant.
   Plus bas sans flèche directe = **lecture seule** ; hors descendance = invisible, `403`/`404` **sans oracle**. Personne
   ne se gère soi-même. L'`OPERATOR_ADMIN` **perd** l'attribution de `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` et la
   création de commerçants et de vendeurs (renforcement). Désactiver un compte : seulement qui gère **tous** ses rôles,
   ou l'`OPERATOR_ADMIN` de son prestataire (`403 USER_HAS_OTHER_MANAGERS` sinon) ; réactivation possible. La
   migration `0128` retire les rôles hors règle (auteur = la personne, audit `actor_id` NULL, `MIGRATION_0128`).
2. **Connexion du personnel** (SPEC 2.0 §3.3, §3.4). Caissier : code d'activation (déjà émis par la 14m) + PIN en un
   appel (`activateCashier`), session de 12 h au plus liée au terminal **en base** (`createStaffSession`,
   `staff_session`), 5 PIN faux = 15 min, `unlockCashier`. PIN des caissiers et superviseurs = mot de passe du royaume
   Keycloak **`cashless-terminal`** (direct grant par l'API, essais **comptés en base avant** l'appel). Vendeurs :
   PIN tiré par le serveur (`GENERATED`) ou choisi par le vendeur (`SELF_CHOSEN`, `activateVendor`,
   `changeVendorPin`), `unlockVendor`. Jeton d'approbation (`createApprovalToken`) : signé par Keycloak, **lié à
   l'action en base** (`approval_token_grant`) ; valideur sur terminal = `SUPERVISOR` seul.

Lots : fondations WP01 (contrat, registres), WP02 (`0128`), WP03 (`0129`), WP06 (royaume) ; API WP04, WP05, WP07,
WP08, WP09, WP10 ; passerelle WP11 (`0130`) ; back-office WP12, WP13 ; clôture WP14. Hors mission :
`OFFLINE_LIMITS_CHANGE`, réglages `enrollment_*` (mission G).

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Écarts déjà acceptés** : ADR-358 à ADR-362, OP-N331 à OP-N336 (portée `EVENT` par l'API seule ; comptes de service
  élargis et bornés ; PIN par direct grant dans le royaume dédié ; session et approbation liées en base ; valideur
  `SUPERVISOR` seul). **Aucun autre.** Chacun a un test qui échoue si la limite s'élargit : écris-le s'il est dans ton
  lot.
- **Aucun faux en production** (règle 2) : tout faux (`FakeTerminalIdentity`, faux SMS, faux e-mail) fait refuser le
  démarrage en production, un test le prouve. Les tests existants restent verts **sans changement d'attente**, sauf
  ceux que la mission change exprès (droits retirés à l'`OPERATOR_ADMIN`, `VendorCreate.pin`) : nomme-les dans la note.
- **Secrets** (NFR-002) : code d'activation, PIN, jeton, empreinte : jamais dans un journal, une ligne d'audit, une
  réponse rejouée par l'idempotence (`transient`), un chemin, une requête d'URL, un message d'erreur ou de commit.
  Comparaison d'empreintes à temps constant (`timingSafeEqual`), recherche du code **par personne**, essai compté en
  base **avant** la comparaison.
- **Sans oracle** (NFR-001) : hors périmètre et inexistant rendent le même code, le même corps, le même chemin de code.
- Migrations nouvelles seulement (`0128`, `0129`, `0130`, une par lot) ; jamais de `.sql` généré modifié. **Aucune
  migration ne nomme un rôle `cashless_*`** (droits : `post-roles.sql`).
- **Codes d'erreur de la base** : `CL086` à `CL092` seulement (`interfaces.md` E1) ; jamais `CL065` à `CL085`.
- Chaque règle nouvelle entre par **un test qui échoue avant le code**.
- **Sources** : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPECIFICATION > PRD. Dans la
  mission, `interfaces.md` prime sur `data-model.md`, `research.md` et les prompts.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus (SQL nouveau compris). **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan, jamais en tâche de fond) : sauvegarde, retire
  le contrôle, constate l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Keycloak** : jamais le Keycloak partagé du porteur (`exports/keycloak`) ni l'API partagée (ngrok,
  `exports/cashless-api-main`) ; un conteneur dédié au lot si tu dois importer un royaume. Aucun `pkill`.
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`, jamais à sa racine.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_ewpXX` (relecture : `cashless_ervXX`). Vérifie que `docker ps` montre
  `cashless-platform-pg17` ; sinon, arrête-toi et signale-le. D'autres missions peuvent tourner avec leurs propres
  bases : n'y touche pas.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_ewpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste. Lanceur par `psql`, depuis la racine de la lane :
  `PGDATABASE=cashless_ewpXX bash <R>/docs/passation-E/scripts/pgtap.sh tests/<f>.sql` (chemin relatif à
  `packages/ledger-sql`). Il échoue sur un `not ok`, une erreur SQL ou un plan non tenu. `reset-db` avant pgTAP si
  Jest a tourné sur la base. La suite complète dure ~35 min : lance tes suites et les gardes transverses seulement.
- **Jest**, depuis `apps/api` de la lane, **dans le même appel Bash** :
  1. `export PGDATABASE=cashless_ewpXX; source ../../tools/dev-db/env.sh; env | grep DATABASE_URL` : **toutes** les
     URL doivent viser ta base ;
  2. puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit`.
- **Droits réels** : tout test Jest tourne sous `cashless_app` sur base neuve ; un INSERT/UPDATE direct sur une table
  sans droit rend `42501`. Ne **jamais** corriger par un GRANT sur la table : une fonction SECURITY DEFINER étroite,
  EXECUTE à `cashless_app` seul dans `post-roles.sql`, plus un test pgTAP qui échoue si le droit direct revient.
- **Mode accéléré** (décision du porteur du 02/12/2026) : seulement les tests ciblés de ton lot ; la batterie complète
  est lancée une fois par l'orchestrateur avant la PR. **Interdits** : batterie complète, test en tâche de fond,
  boucle d'attente `until … sleep` (une commande est tuée à 45 min).
- **Instabilités connues** : `claim-code-order.spec.ts`, `auth-keys.spec.ts`, `transverse/migrate-lock.spec.ts`,
  `vendor-pin-bounds.spec.ts`, `devices/rotation.spec.ts` (401 au lieu de 400 en local), `tests_event_ledger.sql`
  63-66, `sync-pack-verified-bound.spec.ts` sous charge. Préexistants rouges : `tests_14k_rights`, `tests_9b_rights`,
  `tests_refund_drops` (rôle `cashless_bo_app` en trop) ; `npx tsc --noEmit -p apps/back-office` sort à 1 sur les
  matchers jest-dom de `test/` (critère : aucune erreur hors de `test/` et aucune erreur nouvelle).

## Fin d'implémentation

1. `npx eslint <tes fichiers TS>`, `npx prettier --check <tes fichiers>`, `npx tsc --noEmit -p apps/api/tsconfig.json`
   (lis le **code de sortie**, jamais à travers `| tail`) ; back-office : `npx tsc --noEmit -p apps/back-office`.
2. Dans la lane : `git add <tes fichiers>`, puis `git commit -m "feat(WPxx): …"`, message terminé par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push. WP01 : le message contient aussi la
   ligne `Décision du porteur : 13/12/2026 DM-01M9R3YY33PXA4RCYQZCYK1BT0 ADR-307`.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission personnel-droits-01M9R1ES`.
4. `bash <R>/docs/passation-E/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission personnel-droits-01M9R1ES
   --note "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; retouches hors carte ; écarts (renforcent ou
   affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ; preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : voir la section suivante.
- **Gardes transverses à relancer** selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`,
  `tests_default_acl.sql`, `tests_definer_trigger_writers.sql`, suites de la mission (`tests_staff_rights.sql`,
  `tests_staff_login.sql`, `tests_role_scope_bound.sql`), `apps/api/test/unit/errors/sqlstate-map.spec.ts`,
  `test/integration/transverse/errors.spec.ts`, `test/unit/architecture.spec.ts`, `test/unit/production-guard.spec.ts`,
  `node tools/contract-stability/check.mjs`, `npm run check -w @cashless/contracts`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Relecture : à tenter de casser (mission E)

Un `OPERATOR_ADMIN` qui attribue `CASHIER`, `SUPERVISOR` ou `MERCHANT_ADMIN`, ou crée un commerçant ou un vendeur ; une
portée `ORGANIZER` acceptée pour `SUPERVISOR`/`CASHIER` ; une personne qui se gère elle-même ; un `403` ou `404` qui
diffère (code, corps, temps) selon que la personne existe ou non ; une personne hors descendance listée ; un bouton du
back-office présent pour une action que l'API refuse ; un gestionnaire partiel qui désactive un compte, ou un refus qui
liste les autres rôles ; un rôle ou un compte retiré encore accepté à la requête suivante ; le dernier `OPERATOR_ADMIN`
ou `PLATFORM_ADMIN` désactivé ; `CASHIER` et `SUPERVISOR` du même événement ; un rôle attribué sur un événement
`CLOSED` ; un code d'activation cherché par empreinte seule, comparé avec `===`, essayé une 6e fois, ou réutilisable ;
un essai de PIN compté après l'appel à Keycloak, ou dépassé sous 20 essais parallèles ; un caissier bloqué plus ou
moins de 15 min ; un déblocage par la personne bloquée, ou qui change le PIN ; un jeton de session accepté depuis un
autre terminal ; un jeton d'approbation rejoué, d'une autre action, d'un autre corps, du valideur = appelant, d'un
`ORGANIZER_ADMIN` sur terminal ; une opération ajoutée à `APPROVAL_OPERATIONS` sans ADR ; un PIN de vendeur tapé par
l'administrateur ; un PIN `123456` accepté ; un code, PIN ou jeton dans un journal, un audit, une réponse rejouée, une
URL ; un démarrage en production avec un faux ; un compte de service qui appelle une action Keycloak hors liste ; une
migration qui nomme un rôle ; un `.sql` généré modifié.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Analyse du 13/12/2026** (`<M>/analysis-report.md`, verdict prêt) : `interfaces.md` E9 à E14 font foi (E12 prime sur
  §4.1 pour l'emplacement de `TerminalIdentity` : `apps/api/src/identity/staff-accounts/`). NFR-001 (WP04) : écart
  médian mesuré sur au moins 50 essais par cas dans le même processus, sous `SKIP_LATENCY` comme les autres tests de
  latence. **Ne modifie jamais `spec.md`, `plan.md` ni `tasks.md`** : l'analyse deviendrait périmée et bloquerait
  les autres lots.
- **WP02** (13/12/2026) : le CHECK `MERCHANT ⇒ parent_id` est posé par WP14 (E15). `seedVendor` crée le vendeur sous
  une attribution `MERCHANT_ADMIN` temporaire. Restent rouges, **à reprendre par WP09** (droits retirés exprès à
  l'`OPERATOR_ADMIN`) : 9 tests de `vendors.spec.ts` et `vendor-sessions.spec.ts` (`/vendors/:id/pin`,
  `/vendors/:id/status` par un `OPERATOR_ADMIN` → 404). **WP12 ou WP13** : libellés des 11 actions d'audit nouvelles
  dans `operator-audit/messages.*.json` (absents après WP01).
- **WP06** (13/12/2026) : `GET users/<id>/credentials` accepté par le porteur dans la liste fermée de
  `cashless-terminal-admin` (ADR-359, OP-N332). **WP05** : Keycloak 26.8 exige l'étendue `kc-admin-api` dans le jeton
  du compte de service : `cashless-staff-admin` doit la recevoir comme `cashless-terminal-admin`. **WP07** : vérifier
  que `CASHIER_CODE_HMAC_KEY` et `VENDOR_CODE_HMAC_KEY` sont distinctes (`OTHER_KEYS` de `cashier-code.ts`).
  `tools/keycloak/docker-compose.yml` exige les trois secrets `CASHLESS_TERMINAL_*` : à prévenir avant un `up`.
- **WP02, refus 1** : une variable de session (`set_config`) n'est jamais une preuve d'autorisation ; toute fonction
  DEFINER qui reçoit une identité en paramètre vérifie qu'elle appartient au prestataire de la session.
- **WP06 approuvé** : les jetons du royaume `cashless-terminal` portent l'audience `cashless-api`, comme ceux du royaume
  `cashless`. **WP08, WP10, WP11** : vérifier l'émetteur **et** le JWKS du royaume des terminaux (jamais l'audience
  seule) ; test de borne : un jeton du royaume `cashless` à même audience est refusé partout où un jeton du royaume des
  terminaux est attendu, et inversement.
- **WP03, refus 1** (14/12/2026) : `staff_unlock` et `vendor_unlock` acceptent le `SUPERVISOR` (interfaces.md §1.1).
  Caissier : `SUPERVISOR` actif de l'événement d'un rôle `CASHIER` actif de la cible. Vendeur (décision du porteur,
  ADR-363, OP-N337) : `SUPERVISOR` actif d'un événement non clos de l'organisateur parent du commerçant du vendeur.
  Toujours même prestataire, jamais la personne bloquée. `staff_mirror_mark_synced` gardée (ADR-364, OP-N338).
  **WP07/WP08** : prouver en Jest la concurrence de 20 essais de PIN (la base ne la prouve qu'en série).
  **WP08/WP10** : `approval_token_grant_check` ne reçoit pas le terminal : comparer le `device_id` du jeton.
- **Après WP07, blocage 1** (14/12/2026) : `staff_mirror_subject(p_user) → text` ajoutée à `0129` dans la lane c
  (commit f2f482b05, ADR-365) : seule voie de lecture du sujet Keycloak du miroir (`NULL` hors prestataire ou sans
  miroir : traiter `NULL` comme « pas de compte », jamais comme une erreur distincte). `staff_mirror_reconcile` rend
  aussi `kc_subject`. Relance `merge-deps.sh <lettre>` pour la recevoir. **Code du caissier** : `IN_PERSON` seul ;
  `SMS`/`EMAIL` → `409 CONFLICT_STATE` avant toute émission ou retrait de PIN (ADR-366), contrat inchangé.

- **Ajouts de l'orchestrateur dans la lane c** (14/12/2026, après WP07 et WP10) : `cashier_activation_code_issue`
  accepte aussi un `SUPERVISOR` (E9, commit feed2069d) ; `approval_token_grant_check` prend un 4e argument
  `p_device uuid` (commit dea58f17a, ADR-362) : un appelant **terminal** passe toujours son `device_id` (jamais NULL),
  NULL seulement pour un appelant personne. **WP08, WP09** : relancer `merge-deps.sh` pour les recevoir.
- **WP11 approuvé** (14/12/2026). **WP14** : (1) banc e2e `apps/gateway/test/support/two-process-bench.ts` et `sc-001`
  à adapter (déjà rouges avant E : `edge-admin register` → CL070, ADR-304) : `seedIdentityKey` en
  `ON CONFLICT (issuer, kid)`, `GATEWAY_TERMINAL_IDENTITY_ISSUER`, jeton du royaume des terminaux lié à une session ;
  fichiers hors des `owned_files`, à ajouter à la carte de WP14. (2) Test qui tue un repli
  `terminalIdentityIssuer ?? identityIssuer` dans la passerelle (mutation survivante, inoffensive aujourd'hui).
- **WP12 approuvé** (14/12/2026). **WP13** : `setVendorPin` est relayé avec un corps `none` (contrat, ADR-307) ;
  `features/vendors/pin-dialog.tsx` envoie encore un corps : à réécrire (PIN tiré par le serveur, jamais tapé par
  l'administrateur). Les 5 opérations relayées par WP12 (`getUser`, `disableUser`, `enableUser`, `unlockVendor`,
  `unlockCashier`) et les libellés d'audit sont déjà en place : ne pas les dupliquer.
- **Après WP09** (14/12/2026) : `set_vendor_pin(…, NULL)` accepté dans `0129` (lane c, commit 9efaadc34) :
  réinitialisation `SELF_CHOSEN` (empreinte vidée, blocage levé, sessions fermées). **Déblocage depuis un terminal
  sans session** (ADR-367, OP-N341) : pour `unlockVendor` et `unlockCashier` seulement, `approval_token_use` accepte un
  appelant terminal sans session (lane c) ; toute autre opération sans session reste refusée. **Mode du PIN**
  (ADR-368, OP-N342) : `SELF_CHOSEN` si toutes les participations non closes du commerçant le demandent, sinon
  `GENERATED`. **WP08, WP09** : relancer `merge-deps.sh` pour recevoir ces ajouts.
- **Après WP08** (14/12/2026) : `approval_token_use` accepte un terminal sans session pour `unlockVendor` et
  `unlockCashier` (lane c, ed400286f) ; `approval_token_grant_check` refuse aussi un usage dont `caller_device_id`
  n'est pas le terminal de la liaison. `staff_login_state` acceptée (ADR-369, OP-N343) : reportée dans la lane c,
  **WP08 retire sa copie** de `0129`, `post-roles.sql` et `tests_execute_grants.sql`. **401 accepté** (décision du
  porteur) pour une personne d'un autre prestataire sur un terminal : la relecture vérifie qu'un 2xx fait toujours
  échouer la matrice et que le 401 ne dépend pas de l'existence de la personne.
- **Lane c, b5ce7d497** (14/12/2026) : l'empreinte factice de `begin_vendor_pin_check` a un sel de 16 octets (le sel de
  7 octets faisait lever argon2 : `500` au lieu de `401` pour un vendeur à activer). WP09 garde un contournement dans
  `vendor-pin.digester.ts`, à juger en relecture.
- **Lane b, c34e73ba7** (14/12/2026) : `platform-admins-14k.spec.ts` rouge depuis `0128` (nettoyage du test hors de
  `user_reactivate`, refusé à raison par `app_user_reactivation_guard`) ; corrigé dans le test seul, la garde est
  intacte. Un nettoyage de test qui réactive une personne lève les deux gardes, ou appelle `user_reactivate`.
- **WP09 approuvé** (14/12/2026). **WP14** : retirer de `vendor-pin.digester.ts` le contournement de l'empreinte
  factice, devenu sans objet depuis b5ce7d497 ; le test du vendeur à activer (`401`, pas `500`) doit rester vert.
  **WP13** : `createVendor` rend `pin` (mode `GENERATED`, une fois) **ou** `activation_code` et
  `activation_expires_at` (`SELF_CHOSEN`) ; `setVendorPin` est sans corps et rend l'un ou l'autre de la même façon.
  Ces secrets ne s'affichent qu'une fois, jamais dans une URL, un journal ou un état persistant du navigateur.
- **WP08 approuvé** (15/12/2026). **WP14** : mutation survivante dans `staff-session.service.ts` (retrait de
  `if (outcome !== 'OK') return this.refuse(...)` après `begin_staff_pin_check`) : ajouter un test qui fait rendre
  `REFUSED` à la base sans passer par le pré-contrôle `cashierSubject` ni par `CL088`, et constater l'échec sous mutation.
- **WP14, refus 1 et décisions du porteur** (15/12/2026). (1) `device-auth-matrix.spec.ts` : ajouter `activateVendor`,
  `changeVendorPin`, `unlockVendor` (et `/vendors/{}/unlock` aux cas `exclusive`), corriger le commentaire de
  `mission-11b-operations.ts`. (2) **T071b fait dans la mission E** (décision du porteur) : CHECK `MERCHANT ⇒
  parent_id` en migration nouvelle `0131`, les ~61 créations de commerçant sans parent corrigées (tests, pgTAP écrits à
  la main, seeds ; les `.sql` générés par `gen_tests.py`/`gen_golden.py` ou `scenario_reference.json` : modifier le
  générateur, régénérer, jamais le `.sql` à la main). (3) **Réactivation par `PLATFORM_ADMIN`** (décision du porteur,
  « autoriser, borné ») : `user_reactivate` accepte un `PLATFORM_ADMIN` **seulement** pour une personne dont il gère
  tous les rôles (aujourd'hui `OPERATOR_ADMIN` seul), comme pour la désactivation ; même migration `0131` ; tests de
  borne (refus pour toute autre cible, sans oracle) ; écart consigné (ADR suivant libre, OP suivant libre, report
  PRD/PROMPTS). (4) PRD §2.10 : retirer « en cours d'implémentation ».

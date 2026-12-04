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
- **WP01 (03/12/2026, en relecture)** :
  - Lots suivants : `tests_psp_configurations.sql` fige le md5 du corps d'`open_event_ledger` ; un lot qui redéfinit
    cette fonction met ce md5 à jour (retouche hors carte admise, sans changer d'attente).
  - WP10 : `edge_ref_event` (`M/0063`) a une liste de colonnes figée sans `funds_model` : la colonne n'est pas
    répliquée vers la passerelle (désactivée, mission A) ; à consigner (point ouvert, mission V2 de la passerelle).
- **Relecture WP01 (03/12/2026, approuvé)** : WP03 ajoute à `tests_platform_views_payout.sql` un cas du déclencheur
  `event_funds_model_frozen` (`SECURITY INVOKER`) **sous le rôle applicatif** (RLS de `ledger`) : un changement de
  `funds_model` après ouverture reste refusé.
- **WP04 (03/12/2026, en relecture)** :
  - WP07 : `getOperatorPayoutJustification` prend `payout_id` en paramètre de requête **obligatoire** (contrat).
  - `Event.funds_model` est facultatif dans les types générés (l'outil refuse un ajout à un `required` existant) ; le
    serveur l'émet toujours (WP08).
  - WP08 (retouche hors carte admise) : tests qui épinglent l'empreinte du contrat, rouges depuis WP04 :
    `test/unit/contracts/contract-additions-9b.spec.ts` (5), `contract-refund-removal.spec.ts` (2),
    `device-keys-503.spec.ts` (1), `receive-psp-webhook-12b1.spec.ts` (1) : mettre à jour l'empreinte attendue, sans
    autre changement ; et `bounds-validator.spec.ts` (`issuer`). Relancer `x-roles-matrix.spec.ts` et
    `test/integration/docs/api-docs.spec.ts` une fois les cinq routes servies.
  - `check.test.mjs` : compteur de 373 à 393 (retouche de WP04).
- **WP02 (03/12/2026, en relecture)** :
  - **Renforcement (garde 4)** : en `PLATFORM`, un `TOPUP`/`TOPUP_CASH` doit faire entrer l'argent converti par un
    débit d'un compte `ASSET` de la même transaction (`CL001`, « UV sans argent reçu ») ; WP10 l'écrit dans ADR-313.
  - Contrainte « types réservés au `BACKOFFICE` » : nom réel `journal_transaction_check2`.
  - `desk_debt_writeoff_open_at` renvoie `infinity` sans date de fin ou sans réglage (refus fermé).
  - E6 prouvé par la forme d'une recharge `EDGE_SYNC` refusée, pas par `edge_counter_op`.
  - U2 : une seule requête ajoutée en `PLATFORM` (identifiant de `C-CONVERSION`), aucune en `LEGACY`.
  - `tests_payments.sql` : compte de `approval_request_action_check` 24 → 25 (retouche hors carte de WP02).
- **Relecture WP02 (03/12/2026, approuvé)** :
  - WP03 : `issuance_coverage` expose aussi `credited_other` (crédits nets de `WALLET_PAID` par des types autres que
    `TOPUP`, `TOPUP_CASH`, `REVERSAL`, par exemple `ADJUSTMENT` à deux personnes) ; il n'entre pas dans `gap`, mais il
    est lu par la plateforme. WP10 : consigner qu'un `ADJUSTMENT` à deux personnes (`BACKOFFICE`) peut créditer des UV
    sans conversion (comportement antérieur, non élargi par J) et que la plateforme le voit par `credited_other`.
  - WP05 : les lignes de `DESK_DEBT_TO_OPERATOR` ne sont imposées que par le constructeur (la base exige seulement
    `BACKOFFICE` à deux personnes, modèle et délai) : test unitaire exact des lignes obligatoire.
  - Lignes SQL > 100 caractères et commentaires coupés : reformatage à la fusion.
- **WP05 (03/12/2026, en relecture)** :
  - `C-CONVERSION` non soldé est refusé par `CL007` (compte non négatif, contrôle antérieur à la garde) plutôt que
    `CL001` : refus réel, message différent de `interfaces.md` §1.4 ; WP10 l'écrit.
  - Relevé CSV du festivalier (`my-wallet-statement.service.ts`) : la recharge reste **un** mouvement (groupé par
    transaction) ; les deux temps ne se voient que dans les lignes du grand livre. WP10 : à consigner (SC-001 « visible
    sur les relevés » partiellement tenu) ; décision du porteur à demander si le relevé doit afficher deux lignes.
  - Purpose `CONVERSION` sans correspondance comptable (« non mappé ») : WP10 consigne.
  - Retouche hors carte : `closing/calculators/calculator.ts` (`fundsModel: 'LEGACY'`).
- **WP03 (03/12/2026, en relecture) — décisions de l'orchestrateur, qui priment sur `interfaces.md` §1.6** :
  - **Retenue (P3)** : en `PLATFORM`, le montant du versement au prestataire est la **somme signée** des droits nets des
    parties autres que la plateforme (commerçants, organisateur, prestataire), créance restante comprise ; refusé
    (`CL055`) si cette somme est ≤ 0. Les lignes soldent **tous** ces droits, positifs (débit) et négatifs (crédit).
    Une créance sur le prestataire est ainsi retenue sur le versement ; la plateforme ne verse jamais les droits des
    commerçants en laissant la créance de côté.
  - **Casse légale** : le bénéficiaire `LEGAL` (`L-LEGAL-CASSE`) reste admis en `PLATFORM` (en plus d'`OPERATOR` et
    `PLATFORM`) ; WP10 corrige `interfaces.md` §1.6.
  - **WP08** : les lectures de plateforme (`/platform/cash-position`, `/platform/issuance-coverage`) parcourent les
    prestataires actifs et lisent les vues **dans la transaction cloisonnée de chaque prestataire** (droits existants de
    `cashless_app`), puis agrègent côté serveur. Aucun droit nouveau à `cashless_platform`, aucune RLS contournée.
- **Relecture WP07 (04/12/2026, approuvé)** :
  - WP10 : `getOperatorPayoutJustification` annonce `PLATFORM_ADMIN` au contrat, mais une personne de plateforme
    reçoit 403 (`IdentityTenantContext` ne l'admet que sur `/operators/:operator_id/…`), comme sur les routes voisines
    de versement. Plus strict que le contrat : à consigner (point ouvert), décision du porteur à demander.
  - WP10 : `LEGAL` n'est pas un bénéficiaire exprimable côté serveur (`PAYEE_KINDS`), avant comme après J ; la base
    (0108) l'admet en `PLATFORM`. Corriger `interfaces.md` §1.6 en ce sens.
  - `buildPayoutInitiated` (registre seulement) refuse les montants négatifs : les lignes de retenue sont construites en
    SQL par `create_payout_batch` (0108), seul chemin de production.
- **WP06 (04/12/2026, approuvé) — décisions du porteur du 04/12/2026** :
  - **Date d'ouverture du passage en créance** : `desk_debt_writeoff_open_at` (INVOKER) lisait `edge_platform_setting`,
    fermée à `cashless_app` (42501 en production). Décision : **DEFINER étroit**, migration `0109` (lit seulement le
    réglage du délai et la fin du grand livre, `assert_tenant`), `GRANT EXECUTE` à `cashless_app` dans `post-roles.sql`.
    Correctif `fix(WP06)` dans la lane-f, vérifié par l'orchestrateur. WP10 : ADR (droit d'exécution ajouté, raison).
  - **Accès HTTP d'un `PLATFORM_ADMIN`** (aucun prestataire de transaction sur `/ledgers/{id}/…`, décisions de
    `/approval-requests` en transaction plateforme) : **reporté, consigné**. Le passage en créance n'est prouvé que par
    les services ; le 403 est figé par un test. WP10 : point ouvert + ADR (risque : dette non passée en créance par
    HTTP ; condition de levée : mission d'accès de la plateforme aux prestataires) ; report dans `PROMPTS-A-ENVOYER.md`
    et `PRD.md`. Même cause que le 403 de `getOperatorPayoutJustification` (WP07) et, pour WP08, l'impossibilité de
    créer une configuration PSP au titulaire plateforme par l'API.
  - `x-roles-matrix.spec.ts` : 3 cas manquants (`requestDeskDebtWriteoff`, `getDeskDebt`,
    `getOperatorPayoutJustification`) à ajouter par l'orchestrateur à la fusion des lanes.
- **WP06 correctif (04/12/2026, approuvé par l'orchestrateur)** : `0109` (`assert_tenant` en tête) ; le `GRANT EXECUTE`
  existait déjà dans `post-roles.sql` (commentaire seul) ; attente changée dans `tests_conversion_guard.sql` : grand
  livre inconnu → `P0002 Objet introuvable` au lieu de `infinity` (toujours un refus). WP10 : ADR.
- **Relecture WP08 (04/12/2026, approuvé)** :
  - `/platform/cash-position` renvoie 409 s'il y a plusieurs devises (le contrat ne décrit qu'une devise) : contredit
    U1 (« une position par devise, aucun refus »). WP10 : point ouvert, décision du porteur.
  - E5 : aucun PSP au titulaire plateforme ne peut être créé par l'API (route `OPERATOR_ADMIN` seul) : aucune recharge
    PSP possible par l'API sur un événement `PLATFORM`. WP09 : la configuration est posée par les données de démo
    (propriétaire de la base, hors production). WP10 : point ouvert (même cause que l'accès `PLATFORM_ADMIN`).
  - L'export comptable ne traite pas la plateforme comme entité exportable (404) : WP10 consigne.
- **Relecture WP09 (04/12/2026, approuvé)** : WP10 complète `tools/demo-data/README-plateforme.md` (retouche hors carte)
  avec le nom de base admis par `checkSeedTarget` (`cashless_(dev|test|demo|wp*)` ; `cashless_rvXX` est refusé) et les
  montants attendus (Wave 14 775 après 1,5 %, espèces 8 000, versement 22 775, couverture 23 000 / 23 000). Consigner
  la dérogation de démo (configuration PSP plateforme posée par le propriétaire, hors API, développement seulement) et
  l'absence de `PLATFORM_ADMIN` dans le royaume Keycloak (écrans de plateforme non montrables en direct).
- **WP10 (04/12/2026, en relecture)** — ADR-314 (0109), ADR-315 (accès `PLATFORM_ADMIN` reporté), OP-N237 à N244,
  entrée « Mission P » dans `PROMPTS-A-ENVOYER.md`. À faire par l'orchestrateur à la fusion :
  - `apps/api/test/integration/invariants-cloture/consignation.spec.ts` : plafond des OP de N229 à N244 (rouge depuis
    OP-N236) ;
  - `x-roles-matrix` : 3 cas de WP06 et WP07 ;
  - OP-N244 réduit : `plateforme.demo` (`PLATFORM_ADMIN`, sub `…7a0005`) ajouté le 04/12 au royaume Keycloak et à
    `seed-staff.ts` (checkout principal, décision du porteur) ; reste à le semer sur l'API partagée, qui doit d'abord
    porter la mission J.
  - Contradiction à trancher par le porteur au plan de la mission C : C retire `CASH_DEPOSIT`, J le garde en `PLATFORM`.

---
work_package_id: WP03
title: 'Base : achat « Autre » (0123)'
dependencies:
- WP02
requirement_refs:
- FR-102
- FR-103
- FR-104
- FR-105
- FR-106
- FR-107
- FR-108
- NFR-001
- C-001
- C-002
- C-005
- C-006
- SC-002
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: c209ad1c36dba013272abfad7a65b615e93318f2
created_at: '2026-12-21T15:38:28.765053+00:00'
subtasks:
- T010
- T011
- T012
- T013
- T014
- T015
phase: Phase 1 - Base de données
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP01 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- packages/ledger-sql/migrations/0136_desk_other_payment.sql
- packages/ledger-sql/tests/tests_desk_other_payment.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0136_desk_other_payment.sql
- packages/ledger-sql/tests/tests_desk_other_payment.sql
role: implementer
---
# Work Package Prompt: WP03 : Base, achat « Autre » (`0136`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md` (règles, base de test, commandes, fin
de lot), ce prompt, puis seulement :

- `<M>/interfaces-guichet.md` §0 (E1 à E3), §1.1, §1.4, §1.5 (fait foi) ; `<M>/data-model-guichet.md` (tables `other_payment`, comptes,
  gardes de `post_transaction`) ; `<M>/research/guichet.md` R-02, R-03, R-04 ;
- dernières définitions à reprendre (voir « Écarts de numérotation » : elles diffèrent de `interfaces-guichet.md`) :
  `post_transaction` `M/0110_issuance_coverage_spec.sql:15-246` ; vue `issuance_coverage` `M/0110:248-300` ;
  `check_wallet_limits` `schema_grand_livre_cashless.sql:1808-1840` (lecture seule, fichier généré) ;
  `account_purpose_guard` `M/0036_cash_sessions.sql:537-548` ; `journal_transaction_type_check`
  `M/0107_conversion_guard.sql:22-29` ; création de compte modèle : `open_cash_session` `M/0106_platform_ledger.sql:117-`
  (bloc « d. Compte de caisse ») ; `ledger_desk_holder` `M/0106:34` ; RLS de session `M/0036:144-155`.
- tests modèles : `packages/ledger-sql/tests/tests_conversion_guard.sql` (en-tête, aides `pg_temp`, parcours
  `TOPUP_CASH` en `PLATFORM`) ; `tests_cash_sessions.sql` (garde A6 de `account_purpose_guard`).

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

En grand livre `PLATFORM`, la base accepte et garde `TOPUP_OTHER` (achat d'UV payé hors système) : une seule écriture
`A-AUTRE-<moyen>` → `C-CONVERSION` → `L-WAL-<w>-P`, comptes « Autre » créés à la demande, seuils de l'événement,
table `other_payment` dont une garde de base refuse l'achat sans preuve (`CL094`) ou sans superviseur distinct
(`CL095`). Tout grand livre `LEGACY` et tout type existant restent **identiques à l'octet près** (suites actuelles
vertes sans changement d'attente).

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Worktree alloué par lane (`lanes.json`). Aucune dépendance.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- Fichiers : `owned_files` seulement. Aucun TypeScript, aucun `.sql` généré, aucune migration existante, **aucun
  `GRANT`/`REVOKE` ni rôle `cashless_*`** (droits : WP05, `post-roles.sql`). `CREATE OR REPLACE` garde l'OID et les droits.
- **Écarts de numérotation (à signaler dans la note, pas à trancher en silence)** : `interfaces-guichet.md` §1.1 cite 0107 comme
  dernière définition de `post_transaction` et de `issuance_coverage`. C'est faux : `0110` les a redéfinies (garde 5 de
  couverture, vue refaite). Reprends **0110**. Conséquences que `interfaces-guichet.md` ne liste pas, mais qui sont
  obligatoires : (a) la **garde 5** (`0110:203`, `p_type NOT IN ('TOPUP','TOPUP_CASH')`) refuserait `TOPUP_OTHER`
  (« UV sans conversion », `CL001`) : y ajouter `TOPUP_OTHER` ; (b) `check_wallet_limits`
  (`schema_grand_livre_cashless.sql:1825,1829,1832`) ne compte que `TOPUP` et `TOPUP_CASH` : sans correction, un achat
  « Autre » **échapperait au plafond de solde et au plafond mensuel** (FR-106) ; la redéfinir dans 0136.
- Corps repris **mot à mot** ; `diff` ancien/nouveau de chaque fonction redéfinie dans la note de lane, seules les lignes
  annoncées changent. Les fonctions `SECURITY DEFINER` gardent `SET search_path = public, pg_temp` (vérifie
  `pg_proc.proconfig` de `check_wallet_limits` sur la base migrée : l'état final doit finir par `pg_temp`, sinon
  `tests_definer_search_path.sql` rougit).
- Hors lot : `attach_cash_tx` (`M/0036:554`) exige une ligne sur `A-CAISSE` de la session : **impossible pour
  `TOPUP_OTHER`**. Le rattachement à la session passe par `other_payment.cash_session_id` (garde de T013) ; ne touche
  pas `attach_cash_tx`. Signale dans la note que `interfaces-guichet.md` §1.2 (« TOPUP_OTHER attachés ») se lit ainsi.

## Subtask T010 : `TOPUP_OTHER` : type, `post_transaction`, refus CL093

- En-tête de `0136` : mission C, WP03, ADR-351, E1 et E3, « fichier à faire relire par une personne
  (`post_transaction`, gardes) », aucun SQLSTATE hors CL093 à CL095.
- `journal_transaction_type_check` refaite `NOT VALID` depuis `M/0107:22-29` + `TOPUP_OTHER` **en dernière position** (WP08 recopie cet ordre dans `types.ts`) (laisse
  `journal_transaction_check2` : `TOPUP_OTHER` n'est pas un type réservé au back-office).
- `post_transaction` : liste exacte des lignes de `0110` qui changent (numéros du fichier source) :
  `:80` (blocage `CLOSING`, `TOPUP_OTHER` ajouté), `:168` (garde 3), `:179` (garde 2), `:203` (garde 5). Nouveau refus
  `CL093`, **juste après** `SELECT * INTO lg` (`:56-57`), avant toute insertion : `p_type = 'TOPUP_OTHER'` et
  (`lg.funds_model <> 'PLATFORM'` ou `p_source <> 'ONLINE'`), message `Achat « Autre » non admis` (E3 : la source
  non `ONLINE` est couverte).
- `check_wallet_limits` : redéfinie avec `TOPUP_OTHER` dans les trois listes (plafond de solde, plafond mensuel : liste
  de la condition et liste du `SELECT`). Reste du corps identique.
- Cas à tester : achat accepté (lignes de `data-model.md`, quatre lignes, `C-CONVERSION` soldé) ; `LEGACY` → `CL093` ;
  chaque source `OFFLINE_SYNC`, `EDGE_SYNC`, `PSP_WEBHOOK`, `BACKOFFICE` → `CL093` ; `CLOSING` → `CL004` ;
  `TOPUP_OTHER` sans l'argent reçu (aucune ligne `ASSET`) ou sans conversion → `CL001` ; plafond de solde → `CL008`,
  plafond mensuel (somme `TOPUP` + `TOPUP_CASH` + `TOPUP_OTHER`) → `CL009` ; `REVERSAL` d'un `TOPUP_OTHER` accepté,
  contre-passation au-delà de l'original refusée ; `TOPUP` et `TOPUP_CASH` inchangés (rejouer leurs cas de
  `tests_conversion_guard.sql`).
- Piège : `p_type` figure dans l'empreinte de la requête (`:50`) ; ne change rien à son calcul.

## Subtask T011 : `ensure_other_payment_account`, `account_purpose_guard`

- `account_purpose_guard` refaite depuis `M/0036:537-548` : `NEW.purpose IN ('CASH_DESK','PSP','OTHER_PAYMENT')`.
  Reste `SECURITY INVOKER` avec `SET search_path = public, pg_temp` (le commentaire de `0036:530-536` explique pourquoi).
- `ensure_other_payment_account(p_ledger uuid, p_method text) RETURNS uuid` selon `interfaces-guichet.md` §1.1 (signature,
  `SECURITY DEFINER`, `VOLATILE`, `search_path`, `assert_tenant(tenant_of_ledger(p_ledger))` en tête, `CL093` hors
  `PLATFORM`, suffixes `WAVE|OM|TPE|VIREMENT|DIVERS`). Méthode inconnue : `CL001`. `INSERT … ON CONFLICT DO NOTHING`
  puis relecture (modèle `open_cash_session`) ; vérifie après relecture `purpose = 'OTHER_PAYMENT'`, `is_active`,
  sinon `CL029`. Crée aussi la ligne `account_balance` vide (comme `open_cash_session`).
- Cas : création au premier appel puis même identifiant ; cinq moyens, cinq comptes ; `LEGACY` → `CL093` ; prestataire
  étranger → refus (`assert_tenant`) ; `cashless_app` qui fait `INSERT INTO account (… purpose 'OTHER_PAYMENT')` →
  `42501` (imite `tests_cash_sessions.sql:582`, section 9), alors que la fonction réussit.
- Piège : la fonction ne s'exécute pas sous `cashless_app` tant que WP05 n'a pas posé `GRANT EXECUTE` ; tes tests tournent
  en propriétaire.

## Subtask T012 : seuils de l'événement

- `ALTER TABLE event ADD COLUMN other_payment_proof_threshold bigint NOT NULL DEFAULT 10000` et
  `other_payment_supervisor_threshold … DEFAULT 50000`, chacune avec `CHECK (>= 0)` nommé
  (`event_other_payment_proof_threshold_check`, …). Aucun `UPDATE` des lignes existantes.
- Vérifie que la réplication de la passerelle (`M/0063`, déclencheurs `edge_ref_*` sur `event`) ne casse pas avec deux
  colonnes de plus (lis le déclencheur ; si une liste de colonnes est figée, signale-le sans la modifier).
- Cas : défauts ; valeur négative refusée (`23514`) ; événement existant avant 0136 lit les défauts.

## Subtask T013 : table `other_payment`, garde CL094/CL095, immuabilité

- Table selon `data-model.md` (toutes colonnes, CHECK de l'énumération `other_method`, `reference_suffix` 4 caractères
  `[A-Za-z0-9]` **exigé si et seulement si** `proof_kind = 'REFERENCE_SUFFIX'`, `amount > 0`, `tx_id UNIQUE`) ;
  clés étrangères : `cash_session_id` → `cash_session`, `created_by` et `approved_by` → `app_user(id)`, `tx_id` et
  `loss_tx_id` → `journal_transaction`. RLS `tenant_isolation` forcée comme `M/0036:144-155` (liste de tables à imiter).
- Déclencheur d'immuabilité `BEFORE UPDATE OR DELETE` : seul `loss_tx_id` passe de `NULL` à une valeur, une fois ; tout
  le reste, et tout `DELETE`, refusé (`CL001`).
- Déclencheur `other_payment_guard` `BEFORE INSERT` (`SECURITY DEFINER`, `search_path = public, pg_temp`), dans l'ordre :
  1. `tx_id` : transaction du même grand livre et du même prestataire, type `TOPUP_OTHER`, dont le montant débité sur un
     compte `A-AUTRE-*` égale `amount` et dont le suffixe du compte correspond à `other_method` (table des suffixes de
     T011) ; sinon `CL001`.
  2. Session `cash_session_id` : lue `FOR SHARE`, `status = 'OPEN'`, même grand livre, et `device_id` de la transaction =
     celui de la session si la transaction en porte un (équivalent de la garde A8 de `posting_cash_desk_guard`) ; sinon
     `CL029`. Raison : la garde de caisse ne couvre pas `A-AUTRE`.
  3. Seuils lus **à l'écriture** dans l'événement du grand livre (`ledger.scope_id`) : `amount > proof_threshold` sans
     `proof_kind` → `CL094` ; `amount > supervisor_threshold` sans `approved_by` → `CL095`.
  4. `approved_by` fourni : `approved_by <> created_by` (sinon `CL095`) **et**, renforcement à consigner dans la note,
     `cash_actor_allowed(operator, event, approved_by, ARRAY['SUPERVISOR'])` (sinon `CL095`). Le seuil du superviseur est
     strict : `amount = seuil` n'exige rien.
- **Chemin d'écriture (manque d'`interfaces-guichet.md`, à signaler)** : `cashless_app` n'aura aucun `INSERT` sur `other_payment`
  (WP05 retire les droits de table) et §1.1 ne prévoit aucune fonction d'écriture. Ajoute
  `record_other_payment(p_tx uuid, p_session uuid, p_other_method text, p_amount bigint, p_proof_kind text,
  p_reference_suffix text, p_approved_by uuid, p_approval_jti text, p_created_by uuid) RETURNS uuid` : `SECURITY
  DEFINER`, `search_path = public, pg_temp`, `REVOKE ALL … FROM PUBLIC`, `assert_tenant(tenant_of_ledger(…))`, qui insère la
  ligne (le déclencheur `other_payment_guard` fait les contrôles, la fonction n'en contourne aucun) et rend `id`. WP08 ne
  l'appelle qu'après `post_transaction` dans la même transaction ; WP05 pose son `GRANT EXECUTE`. Rejeu : même `tx_id`
  → rend l'`id` existant si tous les champs sont égaux, sinon `CL001`.
- Cas à tester (bornes comprises) : 10 000 sans preuve accepté, 10 001 sans preuve `CL094`, avec suffixe ou `PHOTO`
  accepté ; 50 000 sans superviseur accepté, 50 001 sans `approved_by` `CL095`, avec `approved_by = created_by` `CL095`,
  avec un non-superviseur `CL095`, avec un superviseur distinct accepté ; seuils réglés à 0 (tout exige) et à 20 000
  (la borne suit l'événement, lue à l'écriture) ; session `CLOSING` ou `CLOSED` `CL029` ; transaction d'un autre type,
  de montant différent, de moyen différent `CL001` ; `UPDATE` d'une colonne ≠ `loss_tx_id`, deuxième pose de `loss_tx_id`,
  `DELETE` refusés ; `loss_tx_id` posé une fois accepté.
- Piège : la garde ne peut pas vérifier la présence d'une photo (`receipt_photo` est dans 0138, après la ligne
  `other_payment`) : WP05 pose un contrôle différé. Ne l'invente pas ici ; la base de ce lot n'exige que `proof_kind`.

## Subtask T014 : `issuance_coverage` avec `TOPUP_OTHER`

- Vue refaite depuis `M/0110:248-300` (`CREATE OR REPLACE VIEW … WITH (security_invoker = true)`, mêmes colonnes dans le
  même ordre) : `TOPUP_OTHER` ajouté aux trois listes `etype IN/NOT IN ('TOPUP','TOPUP_CASH'…)` (`:277`, `:281`,
  `:283`). Reprends aussi le `REVOKE ALL ON issuance_coverage FROM PUBLIC` seulement s'il existe dans 0110 : un
  `CREATE OR REPLACE` garde les droits, ne le répète pas.
- Cas : après un `TOPUP_OTHER` de 8 000 et sa contre-passation partielle, `converted = issued = wallets_paid` attendus,
  `gap = 0` (NFR-001) ; `credited_other` n'inclut pas l'achat « Autre ».

## Subtask T015 : pgTAP `tests_desk_other_payment.sql`

- Fichier écrit à la main, même gabarit que `tests_conversion_guard.sql` (en-tête chiffré, `BEGIN`, `\ir
  _grants_for_tests.sql`, aides `pg_temp`, `finish()`, `ROLLBACK`), sans rôle `cashless_*` nommé hors le cas A6 de T011.
  Lanceur : `PGDATABASE=cashless_wp01 bash <R>/docs/passation-RS/scripts/pgtap.sh tests/tests_desk_other_payment.sql`.
- Couvre T010 à T014 et le non-effet sur `LEGACY` (achat espèces, `post_transaction` d'un `PURCHASE`) ; un parcours de
  bout en bout : session ouverte (`open_cash_session`), `ensure_other_payment_account`, `post_transaction`
  `TOPUP_OTHER`, `INSERT other_payment`, `issuance_coverage`.

## Tests

- Chaque règle nouvelle a un test qui échoue **avant** le code (écris T015 par morceaux, vois-le rougir, puis code).
- **Mutation vérifiée au premier plan** (fiche, « Chaque contrôle… ») pour chacun : `CL093` (grand livre, puis source),
  les trois ajouts de liste de `post_transaction` plus la garde 5, les trois de `check_wallet_limits`, `CL094`, `CL095`
  (seuil, distinct, rôle), session `OPEN`, immuabilité, garde de purpose. Reste à vérifier : suites existantes vertes
  (`pgtap.sh` complet après `reset-db.sh`), `tests_definer_search_path.sql` compris.

## Definition of Done

- `0136_desk_other_payment.sql` et son test, lignes ≤ 100 caractères, aucun `.sql` généré touché, aucune migration
  existante modifiée, `git status --short` propre.
- Suites pgTAP complètes vertes, `LEGACY` inchangé ; mutations consignées ; `diff` des trois fonctions et de la vue dans la
  note ; écarts de numérotation et lecture « rattachement » signalés.

## Risques et points de sécurité

- `post_transaction` est la fonction la plus sensible du dépôt : fichier **à faire relire par une personne** (clés,
  droits, comptes d'argent) ; l'agent qui l'a écrit ne vaut pas relecture.
- Tout affaiblissement (garde retirée, liste non étendue qui ouvre un contournement des plafonds) : avant de coder,
  décris-le au porteur (règle 1). Un renforcement (rôle superviseur vérifié en base) se fait, puis se consigne.

## Ce que le relecteur doit tenter de casser

- Un `TOPUP_OTHER` qui passe la garde 5 sans conversion, en `LEGACY`, en source `OFFLINE_SYNC`, ou après `CLOSING`.
- Un achat « Autre » qui dépasse le plafond de solde ou mensuel (`check_wallet_limits`).
- Une ligne `other_payment` sans preuve à 10 001, sans superviseur à 50 001, avec un superviseur égal au caissier,
  avec un seuil changé entre deux écritures, sur une session fermée ou d'un autre terminal.
- Un compte `OTHER_PAYMENT` créé directement par `cashless_app`.
- Un `UPDATE` ou `DELETE` d'une ligne `other_payment`, une seconde perte, la lecture d'une ligne d'un autre prestataire.
- Une fonction redéfinie qui perd `pg_temp` dans son `search_path`, ou une colonne de la vue `issuance_coverage` déplacée.

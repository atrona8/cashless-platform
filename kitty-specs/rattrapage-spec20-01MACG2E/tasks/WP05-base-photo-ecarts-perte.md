---
work_package_id: WP05
title: 'Base : photo, écarts, perte, droits (0125)'
dependencies:
- WP03
- WP04
requirement_refs:
- FR-109
- FR-113
- FR-114
- FR-115
- NFR-003
- NFR-004
- C-001
- C-003
- C-004
- C-005
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: b79b4dc1d28704e7ace1fdb2c62838c65035eea3
created_at: '2026-12-21T20:08:14.380276+00:00'
subtasks:
- T021
- T022
- T023
- T024
- T025
- T026
phase: Phase 1 - Base de données
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP03 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- packages/ledger-sql/migrations/0138_receipts_gaps_loss.sql
- packages/ledger-sql/tests/tests_receipts_gaps_loss.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0138_receipts_gaps_loss.sql
- packages/ledger-sql/tests/tests_receipts_gaps_loss.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/tests/tests_execute_grants.sql
role: implementer
---
# Work Package Prompt: WP05 : Base, photo, écarts, perte, droits (`0138`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces-guichet.md` §0, §1.3, §1.4 (ligne `ADJUSTMENT`), §1.5 ; `<M>/data-model-guichet.md` (`receipt_photo`, vue
  `other_payment_gap`) ; `<M>/research/guichet.md` R-06, R-07, R-10 ; `docs/POINTS_OUVERTS.md` OP-N324 (l. 308, 4829), OP-N325 ;
  `docs/DECISIONS_ADR.md` ADR-352 (l. 6649) ;
- `0136` (WP03) et `0137` (WP04) après `merge-deps.sh` : noms exacts de leurs fonctions, tables et déclencheurs, à
  inscrire dans les droits ;
- modèles : `purge_psp_event_bodies` et `read_psp_event_body` `M/0038_psp_topups.sql:702-740` ; colonne secrète sans
  `SELECT` `post-roles.sql:696-704` ; `match_statement_line` `M/0105_refund_drops.sql:158-195` (écrit
  `external_statement_line.matched_tx_id`) ; `approval_request_action_check` `M/0107_conversion_guard.sql:40-48` ;
  droits de maintenance `post-roles.sql:922-924` et `:1394` ; rappel de §22 `post-roles.sql:1376-1404` (style des
  sections de mission) ;
- tests : `tests/tests_execute_grants.sql` (listes exactes : `cashless_app` `:70-227`, internes `:230-316`,
  `cashless_maint` `:375-388`), `tests_default_acl.sql`, `tests_definer_search_path.sql`, `tests_psp_topups.sql:695-721`
  (purge et lecture du corps).

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

La base garde les photos de reçus **chiffrées et opaques** (jamais lisibles par `cashless_app` sauf par une fonction),
les efface à l'échéance, expose les achats « Autre » sans ligne de relevé, enregistre une perte confirmée, et ce lot
**pose seul les droits de toute la mission** (`0136` à `0138`) dans `post-roles.sql` avec les inventaires de droits à
jour.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Dépend de WP03 et WP04 : `bash
  <R>/docs/passation-RS/scripts/merge-deps.sh <lettre>` avant de coder.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- Fichiers : `owned_files`. **Aucune migration ne nomme un rôle `cashless_*`** (tout `GRANT`/`REVOKE` est dans
  `post-roles.sql`, rejouable). Aucun `.sql` généré. `CREATE OR REPLACE` seulement pour `approval_request_action_check`
  (refaite `NOT VALID`).
- **Écarts à `interfaces-guichet.md` à signaler** : (a) `receipt_photo` gagne `operator_id` (clé de la RLS ; le modèle de données
  n'en a pas) ; (b) la vue `other_payment_gap` est `security_barrier` **et** `security_invoker` (les tables sous-jacentes
  sont à RLS forcée) ; (c) §1.3 dit « au rôle du processus de maintenance (comme `purge_psp_event_bodies` ) » : cette
  fonction-là est accordée à `cashless_app` (`post-roles.sql:739`) ; ici l'EXECUTE de `purge_receipt_photos` va à
  **`cashless_maint`** (le travail d'effacement est dans le processus de maintenance, WP07), à `cashless_app` **pas**.
  (d) `record_other_counts` (WP04), `record_other_payment` (WP03) et `cash_session_other_totals` sont à accorder aussi :
  §1.3 ne les nomme pas, et sans elles `cashless_app` ne peut rien écrire dans `other_payment` ni dans les comptages.
- Doute à consigner, sans changer la signature (WP07 appelle `read_receipt_photo(p_other_payment)`) : la fonction ne
  reçoit pas l'acteur, donc la base ne vérifie pas que le lecteur est `ORGANIZER_ADMIN` ou `OPERATOR_ADMIN` ; ce contrôle
  est dans l'API (WP07) seulement. Propose dans la note une variante à acteur (modèle `read_psp_event_body`), sans la coder.
- Renforcement à coder et consigner : contrôle différé « une photo existe quand `proof_kind = 'PHOTO'` » (T021).

## Subtask T021 : `receipt_photo`, `store_receipt_photo`, `read_receipt_photo`, `purge_after`

- Table `receipt_photo` (`data-model.md` + `operator_id`) : PK `other_payment_id` → `other_payment`, `ciphertext bytea`
  (NULL après effacement), `kid`, `media_type` CHECK (`image/jpeg`, `image/png`), `size_bytes` CHECK (`BETWEEN 1 AND
  2097152`), `sha256` (64 hexa), `purge_after`, `purged_at` ; `CHECK` : `(ciphertext IS NULL) = (purged_at IS NOT NULL)`.
  RLS `tenant_isolation` forcée (modèle `M/0036:144-155`). Déclencheur d'immuabilité : seuls `ciphertext → NULL`,
  `purged_at` et `purge_after` (NULL → valeur, une fois) changent ; `DELETE` refusé.
- `store_receipt_photo(p_other_payment uuid, p_ciphertext bytea, p_kid text, p_media_type text, p_size int, p_sha256
  text) RETURNS void` : `SECURITY DEFINER`, `search_path = public, pg_temp`, `REVOKE ALL … FROM PUBLIC`,
  `assert_tenant`. Refus `CL001` : achat inconnu, `proof_kind <> 'PHOTO'`, photo déjà présente, taille ou type invalide,
  `p_ciphertext` vide ou `p_size` incohérent. **Elle ne reçoit jamais de clair** : aucun contrôle de contenu ici.
- `read_receipt_photo(p_other_payment uuid) RETURNS TABLE (ciphertext bytea, kid text, media_type text, purged_at
  timestamptz)` : `DEFINER`, `STABLE`, `assert_tenant`, aucune ligne si absente ; photo effacée : `ciphertext` NULL et
  `purged_at` renseigné (l'API rend `410`). Lecture seule ; l'audit `RECEIPT_VIEWED` est dans l'API.
- Droits de colonne : `cashless_app` n'a **aucun** `SELECT` sur `ciphertext` (voir T025).
- `purge_after` posé par deux déclencheurs `SECURITY DEFINER` (`search_path = public, pg_temp`) : (1) `AFTER UPDATE OF
  matched_tx_id ON external_statement_line` quand `OLD.matched_tx_id IS NULL AND NEW.matched_tx_id IS NOT NULL`, pour la
  photo de l'achat dont `tx_id = NEW.matched_tx_id` ; (2) `AFTER UPDATE OF loss_tx_id ON other_payment` (NULL → valeur) ;
  chaque fois `purge_after = clock_timestamp() + interval '90 days'` si `purge_after IS NULL` (jamais repoussé). Sans
  rapprochement ni perte, `purge_after` reste NULL (OP-N325).
- Renforcement : déclencheur de contrainte `DEFERRABLE INITIALLY DEFERRED` sur `other_payment` : si `proof_kind =
  'PHOTO'`, une ligne `receipt_photo` existe à la validation (sinon `CL094`). Le test appelle `SET CONSTRAINTS <nom>
  IMMEDIATE` avant de vérifier (les suites finissent par `ROLLBACK`).
- Cas : écriture puis lecture (octets identiques) ; deuxième photo refusée ; `proof_kind` `REFERENCE_SUFFIX` avec photo
  refusé ; 2 097 153 octets, type `image/gif`, `p_size` faux refusés ; autre prestataire : aucune ligne, écriture
  refusée ; ligne de relevé rapprochée → `purge_after` = maintenant + 90 jours ; perte → idem ; second événement ne
  repousse pas ; `PHOTO` sans photo à la validation refusé.

## Subtask T022 : `purge_receipt_photos`

- `purge_receipt_photos(p_now timestamptz) RETURNS integer` : `DEFINER`, sans locataire (comme `purge_psp_event_bodies`),
  `REVOKE ALL … FROM PUBLIC`. `UPDATE … SET ciphertext = NULL, purged_at = p_now WHERE ciphertext IS NOT NULL AND
  purge_after IS NOT NULL AND purge_after <= p_now` ; rend le nombre de lignes. `p_now` NULL : `CL001`. Elle n'efface
  **jamais** une photo à `purge_after` NULL.
- Piège (RLS forcée) : une fonction `DEFINER` sans `app.operator_id` ne voit aucune ligne si le propriétaire est soumis à
  la politique. Regarde comment `psp_event` (0038) y échappe ; le test lance la purge **sans** `app.operator_id` et, si la
  suite sait créer un rôle non superutilisateur propriétaire, sous ce rôle. Si la table ne peut pas être purgée sans
  contourner la RLS, décris l'écart au porteur avant de coder (règle 1).
- Cas : 89 j 23 h non effacée, 90 j effacée ; échéance NULL jamais ; deux prestataires effacés en un appel ; rejouée :
  0 ligne ; après effacement `read_receipt_photo` rend `purged_at`.

## Subtask T023 : vue `other_payment_gap`

- `CREATE VIEW other_payment_gap WITH (security_barrier = true, security_invoker = true)` : colonnes de `interfaces-guichet.md`
  §1.3 (`other_payment_id, ledger_id, tx_id, other_method, amount, created_at, cash_session_id`) ; lignes : achats sans
  `REVERSAL` (`journal_transaction.reverses_id = tx_id`), sans ligne `external_statement_line` rapprochée
  (`matched_tx_id = tx_id`) et sans `loss_tx_id`. Index d'appui si le plan le montre (`external_statement_line
  (matched_tx_id)` partiel) : à justifier dans la note.
- Cas : achat seul (visible) ; rapproché (absent) ; contre-passé (absent) ; en perte (absent) ; deux prestataires
  (cloisonnement) ; session fermée sans rapprochement (visible).

## Subtask T024 : action `OTHER_PAYMENT_LOSS`, `record_other_payment_loss`

- `approval_request_action_check` refaite `NOT VALID` depuis `0107:40-48` + `'OTHER_PAYMENT_LOSS'` (mêmes valeurs, même
  ordre, au bout).
- `record_other_payment_loss(p_other_payment uuid, p_tx uuid) RETURNS void` : `DEFINER`, `assert_tenant`, verrouille
  l'achat `FOR UPDATE`. Refus `CL082` (« perte refusée : achat rapproché, contre-passé ou déjà en perte ») si une ligne de
  relevé le rapproche, si une `REVERSAL` existe, ou si `loss_tx_id` est posé. Contrôle `CL001` de `p_tx` : transaction
  `ADJUSTMENT`, source `BACKOFFICE`, même grand livre et prestataire, deux personnes (`created_by <> approved_by`,
  déjà garanti par la contrainte de `journal_transaction`), qui débite le compte de pertes du payeur
  (`L-OPE-PERTES` ou `L-ORG-PERTES`) et crédite `A-TRANSIT` du même montant `a`, avec `0 < a <= other_payment.amount`.
  Pose alors `loss_tx_id` (la seule colonne que le déclencheur de WP03 laisse changer).
- Cas : perte acceptée (montant plein et partiel) puis `purge_after` posé ; deuxième perte `CL082` ; achat rapproché
  `CL082` ; contre-passé `CL082` ; montant supérieur à l'achat `CL001` ; transaction d'un autre type, d'une autre source,
  sans les bonnes lignes `CL001` ; perte au-delà de `A-TRANSIT` refusée à l'écriture de l'`ADJUSTMENT` (`CL007`, avant
  cette fonction).

## Subtask T025 : `post-roles.sql`, inventaires de droits

- Nouvelle section en fin de `post-roles.sql` (« 24. Mission C, lot WP05, migrations 0136 à 0138 ; ADR-351, ADR-352 »),
  rejouable, avec la mention « A FAIRE RELIRE PAR UNE PERSONNE (droits de la base, photo chiffrée) » :
  - `GRANT EXECUTE … TO cashless_app` : `ensure_other_payment_account(uuid,text)`,
    `record_other_payment(uuid,uuid,text,bigint,text,text,uuid,text,uuid)` (WP03), `cash_session_other_totals(uuid)`,
    `record_other_counts(uuid,int,uuid,jsonb)` (WP04), `store_receipt_photo(uuid,bytea,text,text,int,text)`,
    `read_receipt_photo(uuid)`, `record_other_payment_loss(uuid,uuid)` : **sept** fonctions (lis les signatures exactes
    dans `0136` et `0137` ; elles font foi).
  - `GRANT EXECUTE ON FUNCTION purge_receipt_photos(timestamptz) TO cashless_maint` **seulement**.
  - Tables : `REVOKE ALL ON other_payment, receipt_photo, cash_session_other_count FROM cashless_app` puis `GRANT SELECT`
    sur `other_payment`, `cash_session_other_count` et `other_payment_gap` ; sur `receipt_photo`, `GRANT SELECT (toutes les
    colonnes sauf ciphertext)` sur le modèle de `post-roles.sql:696-704` ; ni `INSERT`, ni `UPDATE`, ni `DELETE`, ni
    `TRUNCATE` nulle part. Rien pour les autres rôles.
  - `REVOKE EXECUTE` (rappel) des fonctions de déclencheur et internes nouvelles (noms lus dans 0136 à 0138).
- Inventaires à mettre à jour dans `tests_execute_grants.sql` : liste exacte de `cashless_app` (`:70-227`) : sept
  fonctions ; liste des internes non exécutables (`:230-316`) : fonctions de déclencheur nouvelles ; liste exacte de
  `cashless_maint` (`:375-388`) : `purge_receipt_photos(timestamp with time zone)` et le libellé du message. Lance **toute**
  la suite pgTAP : toute autre liste figée qui rougit (droits de table, `tests_cash_psp_rights.sql`…) est corrigée ici, dans
  la même logique, et listée dans la note. `tests_default_acl.sql` et `tests_definer_search_path.sql` ne changent pas : ils
  doivent passer (tout `DEFINER` nouveau finit son `search_path` par `pg_temp`).
- Piège : `roles.sql` rend `INSERT` et `UPDATE` à toute relation créée ; seul `post-roles.sql` les retire. Teste sous
  `SET LOCAL ROLE cashless_app` que `SELECT ciphertext FROM receipt_photo` échoue (`42501`) et que `SELECT other_payment_id,
  purge_after` passe.

## Subtask T026 : pgTAP `tests_receipts_gaps_loss.sql`

- Fichier à la main, gabarit `tests_conversion_guard.sql` ; lanceur : `PGDATABASE=cashless_wp03 bash
  <R>/docs/passation-RS/scripts/pgtap.sh tests/tests_receipts_gaps_loss.sql`. Couvre T021 à T025 ; les cas de droits sous
  `cashless_app` (écriture directe refusée sur les trois tables, `SELECT ciphertext` refusé) y sont aussi.

## Tests

- Test qui échoue avant le code pour chaque règle ; **mutation vérifiée au premier plan** de : refus de `SELECT
  ciphertext`, bornes de taille et de type, `purge_after` (rapprochement, perte, non repoussé), `purge_receipt_photos`
  (échéance NULL, borne `<=`), vue (chacune des trois exclusions), `CL082` (chacune des trois causes), contrôle des
  lignes de la perte, contrôle différé de la photo, chaque `GRANT` de la section 24 (retrait : la liste exacte rougit).
- Suites pgTAP complètes vertes après `reset-db.sh` ; `bash packages/ledger-sql/scripts/check-generated.sh` inchangé.

## Definition of Done

- `0138`, son test, la section de `post-roles.sql` et les inventaires de droits ; lignes ≤ 100 caractères ; `git status
  --short` propre ; écarts (a) à (d), doute sur l'acteur de lecture et renforcement du contrôle différé consignés ; liste
  des listes de droits touchées dans la note.

## Risques et points de sécurité

- Fichiers **à faire relire par une personne** : `post-roles.sql` (droits), `0138` (octets de photo, chiffrement amont).
- Écart accepté de la mission : OP-N324 (clé dans la configuration du processus, ADR-352) ; **aucun autre**. Tout `SELECT`
  de `ciphertext` accordé, toute purge qui contourne la RLS ou toute durée de garde plus longue que prévue est un écart
  à soumettre au porteur avant de coder.
- Aucun faux en production : la base n'a pas de clé ; ne mets aucun clair ni clé dans les tests (fixtures de quelques
  octets non réels).

## Ce que le relecteur doit tenter de casser

- Lire `ciphertext` autrement que par `read_receipt_photo` (`SELECT`, vue, `COPY`, fonction de lecture d'un autre
  prestataire), ou écrire/effacer une photo directement.
- Une photo effacée trop tôt (échéance NULL, 89 jours), jamais effacée, ou une échéance repoussée par un second
  rapprochement.
- Un achat rapproché, contre-passé ou déjà perdu qui passe en perte ; une perte supérieure à l'achat ; deux pertes.
- Un achat rapproché qui apparaît encore dans `other_payment_gap` ; un achat d'un autre prestataire qui y apparaît.
- Un `GRANT` de trop dans la section 24 que la liste exacte de `tests_execute_grants.sql` n'attrape pas.

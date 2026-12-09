---
work_package_id: WP02
title: 'Base : appels, redevance, délai, jours fermés, droits'
dependencies: []
requirement_refs:
- C-002
- C-003
- NFR-002
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-appels-redevance-01M9ATR7
base_commit: 01fcae9a1385d20e5a80fc98d08e976471ca87ed
created_at: '2026-12-08T13:50:50.926921+00:00'
subtasks: [T007, T008, T009, T010, T011, T012]
phase: Phase 1 - Fondation
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/
create_intent:
- packages/ledger-sql/migrations/0112_stand_calls.sql
- packages/ledger-sql/migrations/0113_royalty_lines.sql
- packages/ledger-sql/migrations/0114_closed_days.sql
- packages/ledger-sql/tests/tests_14i_stand_calls.sql
- packages/ledger-sql/tests/tests_14i_royalty.sql
- packages/ledger-sql/tests/tests_14i_closed_days.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0112_stand_calls.sql
- packages/ledger-sql/migrations/0113_royalty_lines.sql
- packages/ledger-sql/migrations/0114_closed_days.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/tests/tests_14i_*.sql
role: implementer
tags: []
---
# Work Package Prompt: WP02 — Base : appels, redevance, délai, jours fermés, droits

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/data-model.md` (tables, invariants, diagrammes d'état), `<M>/research.md` R-02 à R-04, R-09 ;
- `packages/ledger-sql/migrations/0111_operator_email_settings.sql` (table de prestataire, RLS), `0084_closing_conditions_steps.sql`
  (`record_closing_step`, `SECURITY DEFINER`), `0008_event_ledger.sql` (`set_event_status`, comptes) ;
- `packages/ledger-sql/post-roles.sql` : section « 19. Mission 14f » (l. ~1325) et le bloc `DO $$` des politiques
  `cashless_platform` (l. ~100-157) ; un test pgTAP de droits voisin (`tests/tests_10a_rights.sql`).

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Aucune dépendance. Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

Les quatre tables, leurs invariants et leurs droits, prouvés par pgTAP. **Fichiers à faire relire par une personne**
(en-têtes « A FAIRE RELIRE PAR UNE PERSONNE »). Ne jamais modifier les `.sql` générés (`schema_grand_livre_cashless.sql`, …).

## Subtask T007 — `0112_stand_calls.sql`

- Table `stand_call` (data-model), RLS `ENABLE` + `FORCE`, `tenant_isolation`, index unique partiel
  `(device_id) WHERE status <> 'CLOSED'` ; fonctions `stand_call_create/cancel/take/close` (interfaces §2) :
  `FOR UPDATE`, contrôles (terminal `ACTIVE` avec `pos_id` non nul, événement `LIVE` pour créer, non `CLOSED` pour
  prendre/clore, seul `taken_by` clôt), erreurs de conflit et de validation existantes.

## Subtask T008 — `0113_royalty_lines.sql`

- `royalty_line` (tenant) avec copies des noms et montants ; garde : aucun `UPDATE` des montants ni de
  `event_id`/`operator_id` (déclencheur) ; `royalty_contest_delay` (PK `operator_id`, `days` 1-90).
- Déclencheur `AFTER UPDATE OF status ON event` quand `NEW.status = 'CLOSED' AND OLD.status <> 'CLOSED'` :
  somme `PLT_REDEV` + `PLT_TAX` du grand livre de l'événement (convention débit positif : lire la 0108), insertion si
  > 0, `ON CONFLICT (event_id) DO NOTHING`.
- `royalty_line_transition(...)` : machine d'états de data-model (y compris échéance calculée : une ligne
  `CONTESTED` échue est d'abord remise `TO_VALIDATE`), retour de la ligne.

## Subtask T009 — `0114_closed_days.sql`

- `closed_day` sans tenant, CHECK par `kind`, index uniques partiels ; `REVOKE` de `cashless_app` (le prestataire n'y
  accède pas dans la 14i).

## Subtask T010 — Droits (`post-roles.sql` § 20)

- `cashless_app` : `stand_call` (SELECT ; écriture seulement par les fonctions), `royalty_line` (SELECT ; écriture par
  la fonction), `royalty_contest_delay` (SELECT de sa ligne).
- `cashless_platform` : ajout nommé au `GRANT` et au bloc `DO $$` : lecture de `royalty_line` (toutes), transition
  par la fonction, `royalty_contest_delay` (SELECT, INSERT, UPDATE), `closed_day` (SELECT, INSERT, DELETE).
- Rien d'autre ; commentaire de section avec la décision du porteur (ADR-328).

## Subtask T011 — pgTAP

- `tests_14i_stand_calls.sql` : un seul ouvert ; transitions permises et refusées ; terminal sans point de vente ;
  événement `CLOSED` ; isolement entre prestataires.
- `tests_14i_royalty.sql` : naissance au `CLOSED` (une fois, montant = écritures), aucune ligne si somme nulle,
  montant non modifiable, toutes les transitions et refus, échéance, droits plateforme bornés.
- `tests_14i_closed_days.sql` : doublons refusés, CHECK, droits.

## Subtask T012 — Exécution

- Base du lot : `PGDATABASE=cashless_wp02 bash packages/ledger-sql/scripts/reset-db.sh` ; pgTAP dans le conteneur :
  `docker cp packages/ledger-sql cashless-platform-pg17:/tmp/` puis
  `docker exec cashless-platform-pg17 pg_prove -U postgres -d cashless_wp02 /tmp/ledger-sql/tests/tests_14i_*.sql` ;
  et la suite complète `npm run test:pgtap -w @cashless/ledger-sql` avec `PGDATABASE=cashless_wp02` si possible.

## Definition of Done

- Migrations appliquées sur base neuve ; pgTAP du lot vert ; suites de droits existantes vertes.

## Risques et consignes au relecteur

- Déclencheur sur `event` : n'agit qu'au passage `CLOSED` ; aucune écriture au grand livre (compter `posting`).
- Politiques `cashless_platform` : bornées aux tables nommées ; aucune lecture d'`event`, `ledger`, `posting`.

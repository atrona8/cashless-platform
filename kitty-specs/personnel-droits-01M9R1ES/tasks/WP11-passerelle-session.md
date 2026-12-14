---
work_package_id: WP11
title: 'Passerelle : session du caissier liée au terminal (réplication 0130)'
dependencies: [WP03]
requirement_refs:
- FR-013
- NFR-003
- C-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: 210decb676f2a707ab9d33aa5d081e9bb7513bfd
created_at: '2026-12-14T10:16:23.618959+00:00'
subtasks: [T054, T055, T056, T057]
phase: Phase 3 - Connexion du personnel
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0130_edge_staff_session.sql
create_intent: [packages/ledger-sql/migrations/0130_edge_staff_session.sql, packages/ledger-sql/tests/tests_edge_staff_session.sql, apps/gateway/migrations/edge-0011_staff_session.sql, apps/gateway/src/staff/staff-session-binding.ts, apps/gateway/test/replication/staff-session.spec.ts, apps/gateway/test/counter/staff-session-binding.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0130_edge_staff_session.sql, packages/ledger-sql/tests/tests_edge_staff_session.sql, apps/gateway/migrations/edge-0011_staff_session.sql, apps/gateway/src/replication/page-schema.ts, apps/gateway/src/replication/reference-store.ts, apps/gateway/src/replication/delta-purge.ts, apps/gateway/src/staff/staff-token.guard.ts, apps/gateway/src/staff/staff-session-binding.ts, apps/gateway/src/staff/identity-keys.service.ts, apps/gateway/src/staff/staff.module.ts, apps/gateway/src/config/config.ts, apps/gateway/test/replication/staff-session.spec.ts, apps/gateway/test/counter/staff-session-binding.spec.ts, apps/gateway/test/counter/staff-guard-conditions.spec.ts, apps/gateway/test/startup/schema.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP11 : Passerelle : session du caissier liée au terminal (réplication 0130)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E1, E6), §1.1 (`createStaffSession`, partie liaison et révocation), §3 (`staff_session_*`) ;
- `<M>/data-model.md` §1.4 (`staff_session`) ; `<M>/research.md` R-03 et R-11 ; `<M>/plan.md` IC-05 ;
- la migration de WP03 (`0129_staff_login.sql`, fusionnée par `merge-deps.sh`) : table `staff_session` ;
- modèles de réplication, à lire par extraits : `packages/ledger-sql/migrations/0058_*.sql` (`edge_reference_change`,
  CHECK de `entity_kind`), `0063_edge_replication.sql` (déclencheurs `edge_ref_trigger`, `edge_ref_emit_many`,
  `edge_ref_backfill` ligne 360 et suivantes, bloc `'staff'` de `edge_replication_page` vers la ligne 1100) et
  **`0065_edge_wp12_fixes.sql`** : la définition **à jour** de `edge_replication_page` (ligne 78, bloc `'staff'` vers la
  ligne 309) ; aucune autre migration ne la redéfinit ;
- côté passerelle : `apps/gateway/migrations/edge-0001_schema.sql` (`edge_staff`, `edge_vendor_session`),
  `edge-0010_*.sql` (dernier numéro), `src/replication/page-schema.ts` (`staff`, `vendor_sessions`),
  `src/replication/reference-store.ts` (application d'une page), `src/staff/staff-token.guard.ts` (conditions 1 à 6),
  `src/staff/identity-keys.service.ts`, `test/counter/staff-guard-conditions.spec.ts`, `test/startup/schema.spec.ts`.

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E11** : la clé répliquée est `staff_session.id` (`uuid`). **E14** : l'émetteur et le JWKS du royaume
  `cashless-terminal` côté passerelle sont dans ce lot (`apps/gateway/src/config.ts`), garde de production comprise.

## Objective

La liaison jeton de session ↔ terminal (`staff_session`, ADR-361) est répliquée vers la passerelle sous le nom
`edge_staff_session`, et la passerelle refuse tout `X-Staff-Authorization` dont le `jti` n'est pas lié au terminal
appelant, ou dont la session est révoquée ou expirée. Un retrait (désactivation, rôle retiré, événement `CLOSED`,
accès renvoyé) se propage à la réplication suivante.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP03 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission personnel-droits-01M9R1ES`.

## Sous-tâches

### T054 — Réplication `0130_edge_staff_session.sql` (+ pgTAP `tests_edge_staff_session.sql`)

- Nouveau genre `STAFF_SESSION` au journal `edge_reference_change` : le CHECK de `entity_kind` (0058) est à remplacer
  (`DROP CONSTRAINT` puis `ADD CONSTRAINT` avec la liste complète plus `STAFF_SESSION`). **Tranché (E11)** :
  `entity_id` = `staff_session.id` (`uuid`, posé par WP03) ; pas de `md5(jti)::uuid`.
- Déclencheur sur `staff_session` (INSERT, UPDATE OF `revoked_at`), sur le modèle du cas `vendor_session` de
  `edge_ref_trigger` : émet vers le grand livre de l'événement du terminal (`edge_ref_event_ledger`). Reprise
  (`edge_ref_backfill`) : verser les sessions non expirées au journal.
- `CREATE OR REPLACE FUNCTION edge_replication_page` = copie **à l'identique** de la définition de `0065` plus un bloc
  `'staff_sessions'` (`jti`, `user_id`, `device_id`, `expires_at`, `revoked_at`, bornés au `device.event_id` et à
  `operator_id` de la passerelle, comme `vendor_sessions`). Ne rien changer d'autre dans la fonction (diff relu ligne
  à ligne). Droits conservés par `CREATE OR REPLACE` ; ajouter un GRANT seulement s'il manque
  (`post-roles.sql`, section en fin de fichier, **retouche hors carte déclarée**, nommée dans la note). **Aucun rôle
  `cashless_*` nommé dans la migration.**
- pgTAP (`pgtap.sh tests/tests_edge_staff_session.sql`) : une session ouverte apparaît dans la page de la bonne
  passerelle et pas dans celle d'un autre événement ni d'un autre prestataire ; une révocation réémet la ligne.

### T055 — `edge_staff_session` et magasin de référence

- `apps/gateway/migrations/edge-0011_staff_session.sql` : table `edge_staff_session(jti text PK, user_id uuid, device_id
  uuid, expires_at timestamptz, revoked_at timestamptz)`, même droit de lecture et d'écriture que `edge_vendor_session`.
- `page-schema.ts` : champ `staff_sessions` (validation stricte comme `vendor_sessions`) ; `reference-store.ts` :
  `INSERT … ON CONFLICT (jti) DO UPDATE` (jamais de remise à NULL de `revoked_at`) ; purge des lignes expirées depuis
  plus de `STAFF_SESSION_RETENTION_HOURS` (36 h par défaut ; reprendre la valeur par défaut, non la variable de l'API)
  dans `delta-purge.ts`.

### T056 — Garde `X-Staff-Authorization` de la passerelle

- `staff-session-binding.ts` (à créer) : `assertSessionBound(tx, jti, deviceId, now)` lit `edge_staff_session` ;
  refuse (`StaffTokenRefused`, `401`, sans dire laquelle des conditions a échoué) si la ligne manque, est révoquée,
  expirée (horloge `GatewayClock`, jamais l'horloge système) ou appartient à un autre terminal. Appelée par
  `StaffAuthorizer.authorize` **avant** les conditions 2 à 6, dans la transaction de l'opération ; ne remplace aucune
  condition existante (R-20 reste intacte).
- La tolérance d'un jeton expiré (`activateMedia`, `takeDeposit`, `createCashTopup`) ne s'étend **pas** à une session
  révoquée : révoquée = refus, toujours. Ligne `jti` absente du jeton = refus.
- **À vérifier d'abord, à signaler sans trancher** : le garde ne connaît qu'un émetteur (`GATEWAY_IDENTITY_ISSUER`,
  `identity-keys.service.ts`). Le jeton de session vient désormais du royaume `cashless-terminal`. Si la passerelle ne
  peut pas le vérifier, ajouter la configuration d'un émetteur et d'un JWKS du royaume des terminaux dans
  `config.ts` de la passerelle (lot propriétaire) sans jamais accepter un émetteur non configuré ; consigne le choix.

### T057 — Tests de la passerelle

- `staff-session.spec.ts` (réplication) : la page applique la liaison, la révocation propagée à la page suivante
  ferme l'accès, la purge ne touche pas une session ouverte. `staff-session-binding.spec.ts` (garde) : même jeton
  depuis un autre terminal → `401` ; session révoquée → `401` ; expirée → `401` ; passerelle hors ligne avec une
  session déjà répliquée et non révoquée → acceptée (SPEC §3.3). Adapter `staff-guard-conditions.spec.ts` et
  `schema.spec.ts` (liste des tables) ; nomme-les dans la note.

## Points de sécurité du lot

- Écart accepté concerné : OP-N334 / ADR-361 (liaison tenue en base, non RFC 8705). Test de borne : la passerelle refuse
  un jeton valide par signature mais lié à un autre terminal ; ce test échoue si la vérification de liaison est retirée.
- Limite connue et voulue : hors ligne, une session répliquée reste acceptée jusqu'à sa fin répliquée ; ne pas la
  « corriger ».
- Aucun faux nouveau ; si un vérificateur en mémoire est ajouté pour les tests, il refuse le démarrage en production
  (règle `registerProductionRule` comme `IDENTITY_KEYS_IN_MEMORY`).
- Fichiers à faire relire par une personne : `0130` (frontière de cloisonnement de `edge_replication_page`),
  `staff-token.guard.ts`, `staff-session-binding.ts`.

## Tests ciblés à lancer

```
PGDATABASE=cashless_ewp11 bash packages/ledger-sql/scripts/reset-db.sh
PGDATABASE=cashless_ewp11 bash <R>/docs/passation-E/scripts/pgtap.sh tests/tests_edge_staff_session.sql
# aussi : tests_edge_replication.sql tests_edge_replication_deferred.sql tests_edge_wp12_fixes.sql tests_edge_rights.sql
#         tests_execute_grants.sql tests_definer_search_path.sql
cd apps/gateway && npx jest test/replication test/counter/staff-guard-conditions.spec.ts \
  test/counter/staff-session-binding.spec.ts test/startup --runInBand --forceExit
```

## Ce que le relecteur doit tenter de casser

Jeton accepté par la passerelle depuis un autre terminal ; session révoquée acceptée après la réplication suivante ;
jeton tolérant (expiré) rendu valide malgré une révocation ; page de réplication qui livre les sessions d'un autre
événement ou prestataire ; `edge_replication_page` modifiée ailleurs que dans le bloc ajouté ; `revoked_at` remis à
NULL par une page rejouée ; émetteur non configuré accepté ; migration qui nomme un rôle `cashless_*` ; `.sql` généré
modifié.

## Definition of Done

- T054 à T057 faits ; pgTAP et Jest ciblés verts ; `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p
  apps/gateway/tsconfig.json` (code de sortie lu) propres.
- Mutation vérifiée pour : liaison au terminal, refus d'une session révoquée, bornage par événement de la page.
- Commit `feat(WP11): …` avec la ligne `Co-Authored-By`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.

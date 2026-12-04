---
work_package_id: WP08
title: Serveur - événement, configurations PSP, lectures de la plateforme
dependencies: [WP03, WP05]
requirement_refs:
- FR-001
- FR-003
- FR-008
- FR-010
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
subtasks: [T034, T035, T036, T037, T038]
phase: Phase 3 - Serveur
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/events/
create_intent: [apps/api/src/organization/platform/platform-ledger.controller.ts, apps/api/src/organization/platform/platform-ledger.service.ts, apps/api/test/integration/platform-conversion/platform-reads.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/events/events.dto.ts, apps/api/src/events/events.service.ts, apps/api/src/configuration/settings-catalog.ts, apps/api/src/psp-configurations/**, apps/api/src/anomalies/anomalies.dto.ts, apps/api/src/organization/platform/platform-ledger.controller.ts, apps/api/src/organization/platform/platform-ledger.service.ts, apps/api/src/organization/platform/platform.module.ts, apps/api/test/integration/platform-conversion/platform-reads.spec.ts, apps/api/test/integration/events/events.spec.ts, apps/api/test/unit/configuration/cascade-resolve.spec.ts, apps/api/test/unit/configuration/settings-catalog.spec.ts, apps/api/test/integration/end-to-end/configuration-journey.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP08 : Serveur, événement, configurations PSP, lectures de la plateforme

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E5, E7), §1.6 (vues `platform_cash_position`, `issuance_coverage`), §2.2, §2.3 ;
- `API/events/events.dto.ts` (l. 8-72), `API/events/events.service.ts` (l. ~100-125, 234-250),
  `API/configuration/settings-catalog.ts` (l. 100-113) ;
- `API/psp-configurations/psp-configurations.service.ts`, `psp-configurations.dto.ts` (l. 30-105),
  `psp-configuration-action.ts` ; garde SQL `M/0037_psp_configurations.sql:175-183, 493-514` (titulaire = détenteur
  des fonds du grand livre : en `PLATFORM`, la plateforme) ;
- routes de plateforme : `API/organization/platform/platform.module.ts`, `platform-access.ts`,
  `API/configuration/platform-config.controller.ts` (modèle de lecture en transaction de plateforme), `API/db/platform-tx.ts` ;
- `API/anomalies/anomalies.dto.ts` (l. 10-31) ; `API/statements/accounting-export.service.ts` (l. ~85-100) ;
- tests : `apps/api/test/integration/events/events.spec.ts` (l. ~190-279 : `issuer_id`, `funds_holder_id`),
  `apps/api/test/unit/configuration/cascade-resolve.spec.ts` (l. ~172), `…/settings-catalog.spec.ts`.

## Objective

Tout événement créé par l'API naît en `PLATFORM` (E7) ; `issuer` disparaît de l'API. En `PLATFORM`, une recharge PSP
n'utilise qu'une configuration au titulaire plateforme, et seule la plateforme peut en créer (renforcement E5). La
plateforme lit sa position par devise et la couverture de l'émission. Le type d'anomalie de couverture est connu de
l'API ; l'export comptable attribue les comptes sans titulaire à la plateforme émettrice (vérifié).

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP03 et WP05 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `owned_files` seulement. E5 est un **renforcement** : fais-le, signale-le. Tout autre élargissement : règle 1.
- Les routes de plateforme lisent des vues `security_invoker` : en transaction de plateforme, vérifie que la
  plateforme voit tous les prestataires (comme les autres lectures de plateforme) ; si ce n'est pas le cas, **ne
  contourne pas la RLS** : arrête-toi et signale (droit à décider).

## Subtask T034 — Événement sans `issuer`, modèle `PLATFORM`

- `events.dto.ts` : retire `issuer` de `CREATE_KEYS` ; un corps qui contient `issuer` : même traitement qu'une clé
  inconnue (relis le comportement actuel : refus 400 ou ignorée ; garde-le) ; `funds_model` n'est **pas** une clé
  admise.
- `events.service.ts` : l'insertion pose `funds_model = 'PLATFORM'` (colonne de WP01) avant `open_event_ledger`.
- `settings-catalog.ts` : retire `issuer` ; description de `funds_holder` : « détenteur du guichet (ADR-313) ».
- `eventDto` : expose `funds_model` en lecture si le contrat (WP04) le déclare.

## Subtask T035 — Configurations PSP au titulaire plateforme (E5)

- Création d'une configuration dont `holder_party_id` est la partie `PLATFORM` : refusée (403) si l'auteur n'est pas
  `PLATFORM_ADMIN` ; la décision de la demande `PSP_CONFIGURATION` correspondante exige aussi un `PLATFORM_ADMIN`
  (`guardDecision`). Le `secret_ref` reste `psp/<plateforme>/<nom>` (règle existante).
- Création d'une configuration au titulaire **non** plateforme : inchangée (événements `LEGACY`).
- La sélection PSP d'un événement `PLATFORM` (`event-psp-selection`) refuse déjà une configuration au mauvais
  titulaire en base (`CL001`) : vérifie que l'API traduit ce refus en 409/422 lisible ; sinon, ajoute un contrôle
  préalable avec le même sens.

## Subtask T036 — Lectures de la plateforme

- `API/organization/platform/platform-ledger.controller.ts` et `platform-ledger.service.ts` (nouveaux) :
  `GET /platform/cash-position` (agrégat par devise de `platform_cash_position`) et `GET /platform/issuance-coverage`
  (`issuance_coverage`), rôle `PLATFORM_ADMIN`, transaction de plateforme ; enregistrés dans `platform.module.ts`.

## Subtask T037 — Anomalie, export

- `anomalies.dto.ts` : `ISSUANCE_COVERAGE_GAP` dans `ANOMALY_KINDS` (et le libellé si une table de libellés existe).
- `accounting-export.service.ts` : **aucun changement** attendu (interfaces §2.2) : un test prouve qu'en `PLATFORM`
  l'export de la plateforme contient les portefeuilles et `C-CONVERSION`, et celui de l'organisateur ne les contient
  pas.

## Subtask T038 — Tests

- `apps/api/test/integration/platform-conversion/platform-reads.spec.ts` :
  1. `createEvent` par l'API : grand livre `PLATFORM`, `issuer_id` = plateforme ; corps avec `issuer` : comportement
     des clés inconnues ; corps avec `funds_model: 'LEGACY'` : refusé ou ignoré, jamais appliqué (E7) ;
  2. E5 : `ORGANIZER_ADMIN` qui crée une configuration au titulaire plateforme → 403 ; `PLATFORM_ADMIN` → demande
     créée ; décision par un non-`PLATFORM_ADMIN` → refus ;
  3. position et couverture : un `PLATFORM_ADMIN` lit les deux ; un `OPERATOR_ADMIN` → 403 ; montants exacts après
     deux achats ;
  4. export comptable (T037).
- Tests existants à aligner **parce que le domaine change** (E7 : un événement créé par l'API est `PLATFORM`) :
  `events.spec.ts` (attentes `issuer_id`, `funds_holder_id` du grand livre), `cascade-resolve.spec.ts`
  (`snapshot.issuer`), `settings-catalog.spec.ts`. Liste chaque attente changée et sa raison dans la note.
- `apps/api/test/integration/end-to-end/configuration-journey.spec.ts` crée un événement par l'API : relance-le ; s'il
  rougit (PSP, versements), **analyse** : c'est attendu si le parcours suppose l'organisateur détenteur ; aligne-le
  sur le modèle `PLATFORM` dans ton lot et liste les attentes changées.

## Validation (base `cashless_wp08`)

- Jest : ton fichier, les tests alignés, `test/integration/psp-configurations/`, `test/integration/anomalies/`,
  `test/integration/statements/`, x-roles (`--testPathIgnorePatterns=/node_modules/` : les cinq routes de J servies).
- Mutations : contrôle E5 retiré → cas 2 ; `funds_model = 'PLATFORM'` retiré de l'insertion → cas 1.

## Definition of Done

- Code et tests commités ; `tsc` vert sur toute l'API (les erreurs `issuer` laissées par WP04 sont levées).
- Compte rendu : attentes de tests changées et pourquoi, renforcement E5, fichiers à faire relire par une personne :
  `psp-configurations.service.ts`, `psp-configuration-action.ts`, `events.service.ts`.

## Reviewer Guidance

- Tenter de créer un événement `LEGACY` par l'API ; une configuration plateforme par un organisateur ; une lecture de
  plateforme par un prestataire.

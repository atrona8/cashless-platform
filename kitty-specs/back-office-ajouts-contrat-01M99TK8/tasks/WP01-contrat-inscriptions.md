---
work_package_id: WP01
title: Contrat, inscriptions, relais et consignation
dependencies: []
requirement_refs:
- C-001
- C-002
- C-004
- C-005
- SC-004
- NFR-005
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: 3a816c30913ed6fc70198d738de2c2463ef488a4
created_at: '2026-12-08T09:59:47.567969+00:00'
subtasks: [T001, T002, T003, T004, T005]
phase: Phase 1 - Fondation
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/unit/contracts/mission-14h-strip.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/**
- packages/contracts/dart/**
- tools/contract-stability/contract-baseline.json
- tools/contract-stability/x-roles/roles.json
- apps/api/test/unit/contracts/**
- apps/back-office/src/generated/operation-roles.ts
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/src/app/api/bff/[operation]/route.ts
- apps/back-office/test/server/bff/**
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
role: implementer
tags: []
---

# Work Package Prompt: WP01 — Contrat, inscriptions, relais et consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite **`docs/passation-bo14h/fiche-implementation.md`**, puis
**`kitty-specs/back-office-ajouts-contrat-01M99TK8/contracts/interfaces-lots.md`** (§1, §3, §4 « Relais », §5), ce
prompt, puis seulement :

- `packages/contracts/openapi.yaml` : `/devices` et `/devices/{device_id}` (~l. 809-930), `/merchants/{merchant_id}/vendors`
  (~l. 2133), `VendorPage` (~l. 14866), paramètres `Cursor`, `Limit`, `VendorMerchantId`, `EventPathId` ;
- le commit `fd950c67d` (14f WP01) comme modèle complet d'ajout au contrat (`git show fd950c67d --stat`) ;
- `apps/api/test/unit/contracts/mission-14f-strip.ts` et un de ses usages (`contract-additions-9b.spec.ts`) ;
- `apps/back-office/src/server/bff/operations.ts` (aide `get`, constante `PAGE`).

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Worktree alloué par lane (`lanes.json`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Poser au contrat les quatre lectures et les deux `x-roles` élargis décidés par le porteur le 08/12/2026, les inscrire
dans la base de stabilité avec cette décision, régénérer tout ce qui dérive du contrat, ouvrir les quatre opérations
au relais du back-office, garder les tests de contrat figés exacts, et consigner ADR et points ouverts. **Aucun code
de l'API ni écran ici** (WP02 à WP08).

## Subtask T001 — Contrat

- Ajouter les quatre chemins et les huit schémas **exactement** comme `interfaces-lots.md` §1 (noms, types,
  `required`, `nullable` par `type: [x, 'null']` ou la convention déjà employée dans le fichier — suivre les voisins).
- Descriptions en français, sur le modèle des voisins : rôles, périmètre, « hors périmètre : `404` neutre », aucun
  secret rendu, pagination. `listAuditEvents` : préciser « prestataire : ses lignes ; plateforme : lignes de la
  plateforme seulement (lecture croisée : mission P, ADR-327) » et la liste des colonnes jamais rendues.
  `getPlatformIdentitySettings` : « liste fermée, aucune clé, aucun mot de passe ; `per_operator_sms_account` vaut
  toujours `false` ».
- `listDevices`, `getDevice` : `x-roles` + `SUPERVISOR` ; descriptions complétées. **Ne touche à aucun autre
  `x-roles`.** Les tags : `Événements` (commerçant), `Vendeurs`, un tag existant adapté pour l'audit et la plateforme
  (ne crée un tag que si aucun ne convient ; s'il en faut un, le déclarer dans `tags:` en tête).
- `node tools/contract-stability/x-roles/apply.mjs` puis `--check`.

## Subtask T002 — Base de stabilité et consignation

- `tools/contract-stability/contract-baseline.json` : entrées `admitted_additions` des nouveaux pointeurs (chemins,
  schémas, `x-roles` modifiés de `listDevices`/`getDevice`, descriptions réécrites), avec les empreintes calculées
  comme pour la 14f (`subtreeHash`, voir `check.mjs`). `node tools/contract-stability/check.mjs` à 0.
- `docs/DECISIONS_ADR.md` : ADR-326 et ADR-327 (`interfaces-lots.md` §5), format des ADR voisins (risque, raison,
  mission qui le lève, condition de levée). ADR-326 contient la ligne `Décision du porteur : 08/12/2026 ADR-326` ;
  le commit qui touche la base de stabilité la porte aussi. `check-baseline-decision.mjs` à 0.
- `docs/POINTS_OUVERTS.md` : OP-N286 à OP-N289 (§5), format des voisins. Vérifie que les numéros sont libres
  (dernier : ADR-325, OP-N285 au 08/12) ; s'ils sont pris, prends les suivants et dis-le dans le rapport.

## Subtask T003 — Types générés

- `npm run generate -w @cashless/contracts` (ou `node packages/contracts/scripts/generate.mjs`) puis
  `npm run generate:dart -w @cashless/contracts` ; `npm run check -w @cashless/contracts` à 0.
- `npm run gen:roles -w @cashless/back-office` : `src/generated/operation-roles.ts` gagne les 4 opérations et
  `SUPERVISOR` sur `listDevices`/`getDevice`.
- `tools/contract-stability/x-roles/roles.json` : à jour si `apply.mjs` ou son test l'exigent (ne cite que des
  contrôles existants ; les fichiers des contrôles de WP02 à WP04 n'existent pas encore → suivre la règle du fichier
  pour une opération pas encore servie, ou laisser la ligne au lot qui sert l'opération et le dire).

## Subtask T004 — Aide de retrait et tests de contrat figés

- Créer `apps/api/test/unit/contracts/mission-14h-strip.ts` sur le modèle exact de `mission-14f-strip.ts` :
  `MISSION_14H_PATHS`, `MISSION_14H_OPERATIONS`, `MISSION_14H_SCHEMAS`, `withoutMission14h(spec)` qui retire les
  ajouts **et rétablit** `x-roles` de `listDevices`/`getDevice` sans `SUPERVISOR` (et leurs descriptions d'avant) ;
  lève une erreur si un élément attendu manque.
- Chaque test figé qui appelle `withoutMission14f` applique d'abord `withoutMission14h` (la 14h est la plus récente).
  Lancer `cd apps/api && npx jest test/unit/contracts` : tout vert. Un test qui rougit encore désigne un ajout non
  retiré ou un `x-roles` touché par erreur : corriger le contrat, pas le test.

## Subtask T005 — Relais du back-office [P]

- `operations.ts` : les quatre entrées de `interfaces-lots.md` §4, à leur place alphabétique ou de section ;
  commentaires d'en-tête « 119 » → « 123 » ici et dans `src/app/api/bff/[operation]/route.ts`.
- `cd apps/back-office && npx jest test/server/bff` : vert (le test confronte chemins et paramètres au contrat).

## Definition of Done

- Les trois étapes de `tools/contract-stability` (fiche) à 0 ; `npm run check -w @cashless/contracts` à 0 ;
  `npx jest test/unit/contracts` (API) et `npx jest test/server/bff` (back-office) verts ; typecheck API et
  back-office à 0 (code de sortie).
- Diff du contrat : 4 chemins, 8 schémas, 2 `x-roles`, aucune autre modification d'opération existante.
- ADR-326/327 et OP-N286 à N289 écrits.

## Risques et consignes au relecteur

- `git diff feat/back-office-ajouts-contrat -- packages/contracts/openapi.yaml | grep '^[-+].*x-roles'` : seules
  les lignes de `listDevices`/`getDevice` (et les 4 nouvelles) apparaissent.
- Aucun schéma nouveau ne porte de champ de secret (`pin`, `hash`, `key` autre que `key_id`, `password`, `token`).
- La matrice `x-roles` complète sera rouge jusqu'aux lots 2 à 4 (opérations pas encore servies) : attendu, rejouée
  par WP09 ; ne pas ajouter de cas ici.

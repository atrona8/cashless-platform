---
work_package_id: WP11
title: "Journal d'audit : panneau de détail et filtres en listes"
dependencies: [WP01]
requirement_refs:
- FR-016
- FR-017
- C-004
- SC-004
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T047, T048, T049, T050, T051]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/audit/
create_intent:
- apps/back-office/scripts/gen-audit-codes.mjs
- apps/back-office/src/generated/audit-codes.ts
- apps/back-office/test/ui/field-inventory/wp11.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/audit/**/*.tsx
- apps/back-office/src/features/audit/**/*.ts
- apps/back-office/src/features/audit/messages.fr.json
- apps/back-office/src/features/audit/messages.en.json
- apps/back-office/test/ui/audit/**
- apps/back-office/scripts/gen-audit-codes.mjs
- apps/back-office/src/generated/audit-codes.ts
- apps/back-office/test/server/audit-codes/**
- apps/back-office/test/ui/field-inventory/wp11.json
role: implementer
tags: []
---
# Work Package Prompt: WP11 — Journal d'audit : panneau de détail et filtres en listes

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US4 ; `<M>/research.md` R-04 ; `<M>/data-model.md` AuditCodes ; interfaces § 3, § 4
- `features/audit/audit-screen.tsx` (filtres, `Detail`), `apps/api/src/audit/audit.service.ts` (union `AuditAction`)
- `packages/ledger-sql/migrations/*.sql` qui font `INSERT INTO audit_log`
- `scripts/gen-operation-roles.mjs` (forme d'un générateur avec `--check`)

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Rendre le journal d'audit lisible (détail dans un panneau, avant et après comparés) et filtrable par listes.

## Subtasks

### T047 — Générateur des codes

`scripts/gen-audit-codes.mjs` : extrait (1) les membres de l'union `AuditAction` d'`apps/api/src/audit/audit.service.ts`,
(2) les littéraux `objectType: '…'` d'`apps/api/src/**`, (3) les constantes `action` et `object_type` des
`INSERT INTO audit_log` des migrations ; écrit `src/generated/audit-codes.ts` (`AUDIT_ACTIONS`, `AUDIT_OBJECT_TYPES`,
triés, avec leur source) ; `--check` sort en 1 si le fichier diffère. Test `test/server/audit-codes/` : `--check` vert, et
un code ajouté dans une copie temporaire de l'union est détecté (contrôle du contrôle). Ajouter un script npm
`gen:audit-codes` ? **Non** (`package.json` appartient à WP19) : documenter la commande dans le rapport.

### T048 — Panneau de détail

Bouton « Voir » par ligne → `SidePanel` : tableau champ / avant / après sur l'union des clés de `before` et `after`
(objets plats ; valeurs imbriquées en JSON indenté), champs modifiés mis en évidence (fond et mention « modifié » pour
les lecteurs d'écran), puis approbateur (nom résolu), demande, identifiant de la ligne, origine. Texte affiché tel quel
(React échappe ; jamais `dangerouslySetInnerHTML`).

### T049 — Filtres

Acteur : `Combobox` des personnes (`listUsers` du prestataire ; pour la plateforme, personnes plateforme si lisibles,
sinon champ identifiant justifié) ; action et type d'objet : `Combobox` sur `AUDIT_ACTIONS` / `AUDIT_OBJECT_TYPES` avec
libellés traduits ; objet : selon le type (événement, commerçant, organisateur… par `Combobox` sur la lecture
existante ; autre type : identifiant, justifié) ; dates : `DateField`. Le 422 « filtre refusé » reste affiché.

### T050 — Libellés

Clés `audit.action.<CODE>` et `audit.objectType.<code>` en fr et en (lot `features/audit` noté `"*"` : es, it, pt par
WP16 à WP18) ; un code sans libellé s'affiche brut avec « code inconnu » (lignes anciennes), y compris dans le CSV.

### T051 — Tests et inventaire

Tests UI (panneau, différences, filtres) ; `field-inventory/wp11.json`.

## Owned files

- `apps/back-office/src/features/audit/**/*.tsx`
- `apps/back-office/src/features/audit/**/*.ts`
- `apps/back-office/src/features/audit/messages.fr.json`
- `apps/back-office/src/features/audit/messages.en.json`
- `apps/back-office/test/ui/audit/**`
- `apps/back-office/scripts/gen-audit-codes.mjs`
- `apps/back-office/src/generated/audit-codes.ts`
- `apps/back-office/test/server/audit-codes/**`
- `apps/back-office/test/ui/field-inventory/wp11.json`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- `gen-audit-codes.mjs --check` vert et prouvé sensible
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).

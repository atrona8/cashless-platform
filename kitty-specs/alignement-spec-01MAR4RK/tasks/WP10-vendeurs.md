---
work_package_id: WP10
title: Vendeurs habilités par point de vente
dependencies:
- WP02
- WP07
requirement_refs:
- FR-013
- FR-014
- NFR-002
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T044
- T045
- T046
- T047
- T048
phase: Phase 3 - Résolution et vendeurs
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/vendors/
create_intent:
- packages/ledger-sql/migrations/0155_vendor_pos_access.sql
- packages/ledger-sql/tests/tests_al_vendor_pos_access.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0155_vendor_pos_access.sql
- packages/ledger-sql/tests/tests_al_vendor_pos_access.sql
- apps/api/src/vendors/**
- apps/api/test/integration/vendors/**
role: implementer
tags: []
tracker_refs: []
---
# WP10 : Vendeurs habilités par point de vente

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-277 (points 2, 6 et 7) ; `<M>/interfaces.md` §4 ; `<M>/plan.md` P6, P7

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Un vendeur ne travaille que sur ses points de vente ; sans choix précis, sur tous ceux de son commerçant.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP02, WP07 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T044 : Tests qui échouent d’abord

- Session, vente, annulation, QR, hors ligne : chacun refuse un vendeur non habilité (`403 VENDOR_NOT_ALLOWED`) ; `ALL` passe ; un point de vente d’un autre commerçant ne s’habilite pas.

## Sous-tâche T045 : Base

- Table, colonne `pos_access`, fonction, RLS, historique des retraits. Les vendeurs existants sont `ALL`.

## Sous-tâche T046 : Contrôles

- Dans les deux fonctions de session ; un retrait ferme l’accès à la requête suivante ; hors ligne, jugé à l’ouverture de la session.

## Sous-tâche T047 : API

- `setVendorPosAccess`, `Vendor.pos_access`, `listTerminalVendors` filtrée et limitée à 100, audit.

## Sous-tâche T048 : Mesure

- p95 d’un paiement avant et après, même machine.

## Definition of Done

- Quatre chemins prouvés
- Mesure dans la note de lane
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : migration et droits.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Terminal déplacé vers un autre point de vente, session ouverte
- Commerçant avec plus de 100 vendeurs

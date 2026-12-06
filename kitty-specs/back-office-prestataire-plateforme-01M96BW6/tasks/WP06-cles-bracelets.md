---
work_package_id: WP06
title: Clés des bracelets
dependencies: [WP01]
requirement_refs:
- FR-010
- FR-011
- NFR-002
- NFR-004
planning_base_branch: feat/back-office-prestataire
merge_target_branch: feat/back-office-prestataire
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-prestataire. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-prestataire unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-prestataire-plateforme-01M96BW6
base_commit: 94cf8f3d2968ef7244559e7f5ddf5f9d645eed40
created_at: '2026-12-06T19:31:54.260971+00:00'
subtasks: [T020, T021, T022]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T20:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/tag-keys/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/tag-keys/page.tsx
- apps/back-office/src/app/[locale]/(staff)/tag-keys/[keyIndex]/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/tag-keys/**
- apps/back-office/src/app/[locale]/(staff)/tag-keys/**
- apps/back-office/test/ui/tag-keys/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 — Clés des bracelets

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14d/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-prestataire-plateforme-01M96BW6/interfaces.md` §0 (surtout §0.9), §3 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/research.md` R-06 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md` : US5, FR-010, FR-011, NFR-002 ;
- schémas `TagKey`, `TagKeyJob`, `TagKeyRequest` ; PNG `OPE-08.png` ; modèle de révocation : `apps/back-office/src/features/devices/device-actions.tsx`.

## Branch Strategy

- Planification et fusion : `feat/back-office-prestataire`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-prestataire-plateforme-01M96BW6`.

## Objective

Clés des bracelets du prestataire : liste, détail, travaux, et trois demandes à deux personnes (nouvelle clé, rotation,
retrait). **Aucune valeur secrète** n'existe dans ces écrans : seules les propriétés de `TagKey` et `TagKeyJob`.

## Subtask T020 — Liste, détail, travaux

- `tag-keys/page.tsx` sous `RequireOperation op="listTagKeys"` : tableau (index, état en mot coloré, portée, événement
  dédié, suffixe de référence `kms_key_ref_suffix` tel quel, création) ; carte « Travaux » (`listTagKeyJobs` : type, état,
  attente, essais, progression, dernière erreur, lien vers la demande `approval_request_id` si présent).
- `[keyIndex]/page.tsx` sous `RequireOperation op="getTagKey"` : le paramètre de route n'est transmis que s'il est un
  entier `^(0|[1-9][0-9]{0,4})$` ≤ 65535 (sinon « introuvable » sans requête).

## Subtask T021 — Demandes

- « Demander une clé » (`requestTagKey`, corps `TagKeyRequest` : portée, événement dédié si la portée l'exige) ;
  « Rotation » (`requestDekRotation`, sans corps) ; « Retirer » (`requestTagKeyRetirement`, sans corps) en fenêtre
  **destructrice**, avertissement affiché **avant** la confirmation (définitif, effets sur les bracelets). Toutes : `202`
  → bandeau `gold` + lien vers la demande. Actions masquées si l'état ne s'y prête pas (clé retirée : aucune action) ;
  l'API reste juge.

## Subtask T022 — Tests

- Rendu ; aucun champ de saisie de clé ; aucune valeur hors schéma ; corps envoyés (aucun corps pour rotation et
  retrait) ; avertissement présent avant la confirmation ; 202 ; `keyIndex` invalide → aucune requête ; droits ; aucun
  `style`. **Contrôle positif** : si l'avertissement est retiré, un test échoue.

## Points de sécurité

- **À faire relire par une personne** : écrans des clés (règle 4). Rien n'est journalisé côté client.

## Ce que le relecteur doit casser

- Une valeur de clé affichée ou demandée ; un retrait sans avertissement préalable ; un `keyIndex` non contrôlé relayé.

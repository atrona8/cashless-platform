---
work_package_id: WP03
title: Libellés dans les écrans existants, groupe A
dependencies: [WP02]
requirement_refs:
- FR-013
- FR-014
- NFR-006
- SC-003
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
subtasks: [T010, T011, T012, T013]
phase: Phase 3 - Reprise des libellés
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/anomalies/**
- apps/back-office/src/features/approvals/**
- apps/back-office/src/features/devices/**
- apps/back-office/src/features/media/**
- apps/back-office/src/features/search/**
- apps/back-office/src/features/sales/**
- apps/back-office/test/ui/anomalies/**
- apps/back-office/test/ui/approvals/**
- apps/back-office/test/ui/devices/**
- apps/back-office/test/ui/media/**
- apps/back-office/test/ui/search/**
- apps/back-office/test/ui/sales/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — Libellés dans les écrans existants, groupe A

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §0 et §2 (signatures de `ObjectLabel`) et §5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : US6, FR-013, FR-014 ;
- code : `apps/back-office/src/components/object-label.tsx`, `apps/back-office/src/lib/names/types.ts` (livrés par WP02, déjà fusionnés dans ta
  lane par `merge-deps.sh`) ; les fichiers de ton groupe.

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Dans les écrans de `anomalies`, `approvals`, `devices`, `media`, `search` et `sales`, remplacer l'affichage **brut**
d'un identifiant d'objet par `<ObjectLabel type id />`. **Aucune autre modification** : pas de refonte, pas de nouvelle
clé de texte, pas de changement de logique, de requête ni de structure. `ObjectLabel` n'est pas à modifier (WP02).

## Subtask T010 — Inventaire

- Cherche, dans les fichiers de ton groupe, chaque endroit où un identifiant d'objet est rendu tel quel (champs
  `*_id` affichés, `{id}`, `.slice(0, 8)` maison, `<code>` d'identifiant). Établis la liste dans ta note : fichier,
  type d'objet (`event`, `organizer`, `operator`, `merchant`, `jurisdiction`, `user`, `device`), conservé ou non.
- Ne touche pas aux identifiants qui ne sont pas des objets de ces sept types (transaction, demande, lot, jeton…) ni à
  un identifiant utilisé comme clé React, valeur d'URL ou valeur de formulaire.

## Subtask T011 — Remplacement

- Remplace chaque affichage retenu par `<ObjectLabel type="…" id={…} />` ; si l'écran porte déjà le nom de l'objet
  (liste qui le rend), passe-le en `name` pour éviter toute lecture. Les écrans de ton groupe n'ajoutent aucun appel
  d'API par eux-mêmes.
- L'affichage d'un identifiant de terminal (`device`) passe aussi par `ObjectLabel type="device"` (identifiant abrégé,
  copiable, aucune lecture).

## Subtask T012 — Tests adaptés

- Les tests de `test/ui/{anomalies,approvals,devices,media,search,sales}/**` ne changent **que** pour le sélecteur ou
  le texte attendu d'un identifiant (désormais « Nom · abc12345 » ou `abc12345`). Justifie chaque attente changée dans le
  message de commit. Ne retire aucun cas de comportement. Le relais simulé répond aux lectures de noms ou, à défaut, le
  libellé garde l'identifiant seul : les tests ne doivent pas dépendre d'une lecture de nom, sauf un test ajouté.

## Subtask T013 — Un test de libellé par feature

- Ajoute, par feature qui a au moins un remplacement, un test qui montre l'identifiant complet en `title` et le format
  abrégé. Contrôle positif : remets l'identifiant brut ; ce test échoue.

## Definition of Done

- `npx jest test/ui/{anomalies,approvals,devices,media,search,sales} --selectProjects ui --runInBand` vert ; typecheck,
  eslint, prettier propres sur les fichiers touchés.
- Note : liste de l'inventaire, attentes de test changées (avec raison), aucune retouche hors carte.

## Ce que le relecteur doit casser

- Une modification de logique, de requête, de structure ou de clé de texte dans un écran (diff hors affichage d'id).
- Un identifiant brut resté affiché pour un objet des sept types ; un identifiant de non-objet transformé à tort.
- Un test de comportement retiré ou affaibli ; un appel d'API ajouté ; un `style` en ligne.

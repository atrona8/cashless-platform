---
work_package_id: WP08
title: Terminaux, bracelets, anomalies, modèles de téléphone
dependencies: [WP02]
requirement_refs:
- FR-007
- FR-008
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: 9d069adc565c3ea128d5fc63db68e603064cb784
created_at: '2026-12-06T16:31:40.744087+00:00'
subtasks: [T034, T035, T036, T037]
phase: Phase 3 - Coque et écrans
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/devices/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/devices/**
- apps/back-office/src/features/media/**
- apps/back-office/src/features/anomalies/**
- apps/back-office/src/app/[locale]/(staff)/devices/**
- apps/back-office/src/app/[locale]/(staff)/media/**
- apps/back-office/src/app/[locale]/(staff)/anomalies/**
- apps/back-office/src/app/[locale]/(staff)/phone-models/**
- apps/back-office/test/ui/devices/**
- apps/back-office/test/ui/media/**
- apps/back-office/test/ui/anomalies/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP08 — Terminaux, bracelets, anomalies, modèles de téléphone

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §3, §4 et §8 ; `<M>/spec.md` : US2, FR-007, FR-008, FR-010, FR-019 ;
- PNG : `ORG-09.png` (terminaux), `SUP-03.png` (terminaux superviseur), `ORG-13.png` et `SUP-06.png` (bracelets),
  `ORG-15.png` (anomalies), `ORG-16.png` (détail avec liste clé-valeur) ;
- code : `<A>/src/features/{devices,media,anomalies}/*`, pages `devices`, `media`, `anomalies` et `phone-models`,
  tests `<A>/test/ui/{devices,media,anomalies}/*`.

## Objective

Appliquer l'apparence des maquettes aux écrans d'exploitation sur le terrain : terminaux (liste, fiche, suspendre,
réactiver, révoquer), bracelets (liste, fiche, liste noire, perte, récupération, réintégration), anomalies (liste,
classement) et modèles de téléphone. Les écritures de la 14b gardent leur comportement exact : motif obligatoire,
avertissement avant la révocation, demande à deux pour la réintégration.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP02 : `merge-deps.sh`, puis `npm ci` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T034 — Terminaux

- `devices-screen.tsx` :
  - `PageHeader` ;
  - barre de filtres restylée ;
  - tableau : nom ou identifiant court, modèle, niveau NFC (`nfc-badge.tsx` devient un mot coloré ou une étiquette
    neutre, **jamais** une action), dernier contact (`DateTime`), état en mot coloré (actif `ok`, suspendu `warn`,
    révoqué `danger`).
- `device-detail.tsx` : `PageHeader` avec `back` ; à droite, l'état ; `KeyValueList` des champs actuels ; barre
  d'actions (`device-actions.tsx`) dans l'en-tête ou dans une carte « Actions ».
- `device-actions.tsx` et `use-device-action.ts` : **classes seulement**. La révocation garde sa fenêtre
  `destructive` et son avertissement affiché avant la saisie.
- `phone-models-screen.tsx` et la page `phone-models` : `PageHeader` et tableau restylé.

## Subtask T035 — Bracelets

- `media-list.tsx` : `PageHeader`, recherche (icône `search`), tableau avec code imprimé, état en mot coloré (statuts
  de `status.ts`, tons à aligner sur §4 sans changer les valeurs) et date.
- `media-detail.tsx` : `PageHeader` avec `back` ; état ; `KeyValueList`. Le panneau d'identification (`KycPanel`,
  propriété de WP09) est monté tel quel, sans modifier son fichier. Les actions (`media-actions.tsx`,
  `use-media-action.ts`) : classes seulement. Une demande de réintégration en attente s'affiche en bandeau `gold` si
  c'est déjà un état lu ; sinon rien de nouveau.

## Subtask T036 — Anomalies

- `anomalies-list.tsx` : `PageHeader`, filtres restylés, tableau avec type (`kinds.ts`), montant (`Money`), date et
  état en mot coloré. Une anomalie ouverte à classer par la personne porte l'état `gold` « À traiter », avec la même
  condition que celle qui affiche l'action de classement.
- `classify-dialog.tsx` : classes seulement. Il s'appuie toujours sur `WriteDialog` et `useWrite`.

## Subtask T037 — Tests

- Mets à jour `devices.test.tsx`, `device-actions.test.tsx`, `media.test.tsx`, `media-actions.test.tsx` et
  `anomalies.test.tsx` seulement pour la structure et les formats. **Tous** les cas d'écriture restent : motifs de 9,
  10 et 501 caractères, révocation avec avertissement, clé unique, réauthentification, rôle sans droit, `409`.
- Ajoute un cas par écran : rendu sans attribut `style` ; état en mot coloré présent (texte, pas de pastille).
- Messages fr et en ajoutés (« À traiter ») ; `i18n-keys` vert.

## Points de sécurité

- L'avertissement de révocation définitive reste affiché **avant** la saisie, et le bouton reste destructeur.
- Le niveau NFC reste une information, jamais une action. Aucune donnée personnelle du festivalier ajoutée à une
  liste.

## Definition of Done

- `typecheck`, `jest test/ui/devices test/ui/media test/ui/anomalies` et `eslint` propres.
- Note du lot : tons d'état choisis pour chaque statut (terminal, bracelet, anomalie).

## Ce que le relecteur doit casser

- Un diff de logique dans `*-actions.tsx`, `use-*-action.ts` ou `classify-dialog.tsx`.
- Un avertissement de révocation déplacé après la saisie.
- « À traiter » affiché à un rôle qui ne peut pas classer.
- `KycPanel` modifié par ce lot.

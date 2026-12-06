---
work_package_id: WP05
title: Approbations et talon à deux signatures
dependencies: [WP02]
requirement_refs:
- FR-011
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: ad3f13a83d7d4f3f4d2bdcb23e50606847260150
created_at: '2026-12-06T16:18:29.866643+00:00'
subtasks: [T023, T024, T025, T026]
phase: Phase 3 - Coque et écrans
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/approvals/
create_intent:
- apps/back-office/src/components/ui/two-signature-stub.tsx
- apps/back-office/test/ui/approvals/stub.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/components/ui/two-signature-stub.tsx
- apps/back-office/src/features/approvals/**
- apps/back-office/src/app/[locale]/(staff)/approvals/**
- apps/back-office/test/ui/approvals/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — Approbations et talon à deux signatures

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §4, §7 (talon et exception de propriété sur `globals.css`) et §8 ; `<M>/research.md` R-06 ;
  `<M>/data-model.md` « SignatureStub » ; `<M>/spec.md` : US3, FR-011, FR-019 ;
- `docs/maquettes-backoffice-v2/html/styles.css` lignes 194 à 210 (`.stub`) ; PNG `COM-04.png` (liste, onglets) et
  `COM-05.png` (détail et talon), `ORG-16.png` (autre talon) ;
- `packages/contracts/openapi.yaml`, schéma `ApprovalRequest` (champs et énumération `status`) ;
- code : `<A>/src/features/approvals/*`, `<A>/src/lib/staff/staff-context.tsx` (`profile.user_id`), tests
  `<A>/test/ui/approvals/*`.

## Objective

Donner aux écrans d'approbation (liste COM-04, détail COM-05) l'apparence des maquettes. Sur le détail, ajouter le
**talon à deux signatures**, signature visuelle du produit : l'auteur de la demande d'un côté, la seconde personne
attendue ou qui a décidé de l'autre. Le panneau de décision de la 14b (approuver, refuser avec une note, jamais
proposé à l'auteur) ne change **pas** de comportement.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP02 : `merge-deps.sh`, puis `npm ci` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T023 — `TwoSignatureStub`

- `<A>/src/components/ui/two-signature-stub.tsx`, signature d'interfaces §7. Deux moitiés en grille de deux colonnes,
  séparées par un pointillé `line2` de 2 px, avec encoches en haut et en bas.
- Les encoches se font en pseudo-éléments : ajoute **un seul bloc** à la fin de `<A>/src/app/globals.css`, balisé
  `/* stub (WP05) */` … `/* fin stub (WP05) */`, sous `@layer components`, avec une classe `.stub` et ses `::before` et
  `::after` (valeurs de `styles.css` 194 à 207, en variables `var(--color-…)`). C'est la seule retouche permise de ce
  fichier (interfaces §7).
- Chaque moitié affiche le titre (« Demande » ou « Seconde personne »), « qui » en 15 px `font-semibold`, la date
  (`DateTime`) et, du côté de la seconde personne, l'état en mot coloré (`Badge`). En attente, le texte est `goldink`
  avec l'icône `clock`.
- Moitié `isYou` : filet `goldbg` de 3 px en haut. La note de décision (refus) s'affiche sous la seconde moitié en
  `ink2`.
- Accessibilité : `role="group"` et `aria-label` (« Signatures de la demande ») ; chaque moitié est titrée (`h3` ou
  `aria-labelledby`).

## Subtask T024 — Détail d'une demande

- `approval-detail.tsx` :
  - `PageHeader` avec `back` vers la liste ; titre = libellé de l'action (déjà dans les messages) ; sous-titre = cible ;
  - à droite, l'état en mot coloré ;
  - le talon juste sous l'en-tête ;
  - puis une `Card` « Détail » avec `KeyValueList` (`dl`) pour le reste des champs, sans perdre de champ affiché
    aujourd'hui ;
  - le panneau de décision en pied de carte ou dans une carte dédiée.
- Correspondance avec le talon, sans transformer les données :
  - `requester.who` = « Vous » si `requested_by === profile.user_id`, sinon la valeur affichée aujourd'hui (identifiant
    court, comme l'écran actuel) ;
  - `requester.at = requested_at` ;
  - `second.state` vient de `status` : `PENDING` → `waiting` (« En attente d'une seconde personne », avec l'échéance
    `expires_at`), `APPROVED` ou `EXECUTED` → `approved`, `REJECTED` → `rejected`, `EXPIRED` → `expired`, autre →
    `other` avec la valeur brute ;
  - `second.who = decided_by` (« Vous » si c'est la personne), `second.at = decided_at`, `note = decision_note`.

  Vérifie les valeurs exactes de `status` dans le contrat et adapte la table. Signale tout écart dans la note.
- `decision-panel.tsx` et `use-decision.ts` : **classes seulement**. `git diff` ne doit montrer aucun changement de
  condition, d'appel, de clé ni de message.

## Subtask T025 — Liste des demandes

- `approvals-screen.tsx` : `PageHeader`, puis `Tabs` si l'écran a déjà des filtres d'état (sinon garde les filtres
  actuels restylés : **pas** de nouvel onglet qui supposerait une donnée absente). Ensuite le tableau restylé : action,
  auteur, date (`DateTime`), échéance, état en mot coloré.
- Une demande que la personne peut décider (en attente, non auteur, droit `canCall`) porte l'état `gold` « À
  valider » : c'est l'action attendue (§0.3). Elle se calcule avec les **mêmes** conditions que le panneau de décision
  (réutilise la fonction existante si elle existe, sinon extrais-la sans en changer la logique, et teste-la).

## Subtask T026 — Tests

- `test/ui/approvals/stub.test.tsx` (nouveau) :
  - attente, approuvée, refusée avec note, expirée, état inconnu ;
  - « Vous » des deux côtés ;
  - aucun attribut `style`.
- Mets à jour `approvals.test.tsx` et `decision.test.tsx` **seulement** pour la structure (sélecteurs). Tous les cas
  de décision restent : jamais à l'auteur, note obligatoire au refus, demande décidée ailleurs, clé unique.
- Messages fr et en : titres des moitiés, états du talon, « Vous », « À valider ». `i18n-keys` vert.

## Points de sécurité

- La règle « jamais à l'auteur » reste dans le panneau, avec le même code. L'état « À valider » n'est qu'un affichage,
  et l'API reste seule juge (NFR-002 de la 14b).
- Aucune donnée personnelle ajoutée : pas de nom recherché. Aucune opération ajoutée (C-001).

## Definition of Done

- `typecheck`, `jest test/ui/approvals` et `eslint` propres. Le bloc CSS est balisé et unique dans `globals.css`.
- Note du lot : table `status` → état du talon effectivement utilisée, et tout écart avec le contrat.

## Ce que le relecteur doit casser

- Le panneau de décision proposé à l'auteur, ou un diff de `decision-panel.tsx` au-delà des classes.
- Un talon qui invente un nom ou un état ; une demande expirée affichée « en attente ».
- « À valider » affiché à l'auteur ou à un rôle sans droit.
- Un style en ligne ou un second bloc dans `globals.css`.

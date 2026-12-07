---
work_package_id: WP06
title: Terminaux, suspendre, réactiver, révoquer (US2)
dependencies: [WP04]
requirement_refs:
- FR-004
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: ab26f8b2f1de243ef9605a02a776bbbbfbe47626
created_at: '2026-12-04T15:47:49.606046+00:00'
subtasks: [T026, T027]
phase: Phase 2 - Familles d'écritures
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/devices/
create_intent:
- apps/back-office/src/features/devices/device-actions.tsx
- apps/back-office/src/features/devices/use-device-action.ts
- apps/back-office/test/ui/devices/device-actions.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/devices/**
- apps/back-office/src/app/[locale]/(staff)/devices/**
- apps/back-office/test/ui/devices/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 — Terminaux

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 et §5 ; `<M>/contracts/bff-operations.md` : lignes « Terminaux (US2) » ;
- `<M>/data-model.md` § « États pilotés » (terminal) ; `<M>/spec.md` : US2, FR-004, FR-016 à FR-018 ;
- `packages/contracts/openapi.yaml` : `suspendDevice`, `reactivateDevice`, `revokeDevice` ; schémas
  `DeviceStatusChangeRequest`, `DeviceAdminDetail` ;
- code à étendre : `<A>/src/features/devices/{device-detail,devices-screen,nfc-badge,messages}`.

## Objective

Depuis la fiche d'un terminal (`devices/[deviceId]`, existante, sans action au premier lot), le prestataire ou
l'organisateur suspend, réactive ou révoque le terminal, avec un motif obligatoire, et un avertissement explicite
avant la révocation définitive. Les actions proposées dépendent du statut courant ; l'API reste seule juge.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP04 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-ecritures-01M90MS5`.

## Règles communes d'écriture (rappel, `<M>/interfaces.md` §4 et §5)

- Toute écriture passe par `useWrite` et `WriteDialog` (`<A>/src/lib/api/use-write.ts`,
  `<A>/src/components/write-dialog.tsx`) : jamais de `bffPost` direct depuis un composant, jamais de `fetch`.
- La clé d'idempotence est créée à l'ouverture du dialogue (`newIdempotencyKey`) et gardée pour tout nouvel essai et
  après réauthentification ; un double clic n'écrit qu'une fois (bouton désactivé pendant `pending`).
- Action masquée si `canCall(roles, op)` est faux (`<A>/src/lib/roles.ts`) : c'est du confort, l'API reste seule juge ;
  aucun droit n'est accordé côté client, aucun rôle n'est recopié à la main.
- Motif ou note obligatoire là où le contrat l'exige : minimum contrôlé avant l'envoi, mais le refus de l'API
  (`VALIDATION_FAILED`) s'affiche aussi, sous le champ concerné.
- Erreurs par code stable via `messageForFailure` (`<A>/src/lib/errors.ts`) ; une erreur de champ s'affiche sous le
  champ ; jamais le `detail` brut de l'API comme seul message. `REAUTH_REQUIRED` est géré par `useWrite` (ne pas le
  traiter dans l'écran).
- Messages FR et EN complets dans `src/features/<f>/messages.{fr,en}.json` ; le test `i18n-keys` doit rester vert.
- Aucune donnée personnelle ni jeton dans une URL, la console, un journal, `localStorage`, `sessionStorage` ou une clé
  de requête. Aucun lot n'ajoute d'opération au relais (WP04 les a toutes) ; une opération manquante se signale.
- Après une écriture réussie : invalider les clés de requête concernées (liste et fiche) pour afficher l'état rendu
  par l'API, sans recalcul local.

## Subtask T026 — Actions sur un terminal (suspendre, réactiver, révoquer)

- **But** : trois actions sur la fiche, chacune dans un `WriteDialog` à motif obligatoire.
- **Fichiers** : `device-actions.tsx` (nouveau, barre d'actions de la fiche), `use-device-action.ts` (nouveau :
  enveloppe `useWrite` + mise à jour de `['getDevice', id]` avec le `DeviceAdminDetail` rendu, et invalidation de la
  liste), `device-detail.tsx` (monte la barre), `messages.{fr,en}.json`.
- **Corps commun** (`DeviceStatusChangeRequest`) : `{ reason }`, **10 à 500 caractères** ; compteur visible ; bouton
  de confirmation désactivé sous 10 caractères ; erreur de l'API sous le champ.
- **Actions selon le statut** (confort d'affichage, l'API juge) :

  | Statut courant | Actions proposées | Opération |
  |---|---|---|
  | `ACTIVE` | Suspendre ; Révoquer | `suspendDevice` ; `revokeDevice` |
  | `SUSPENDED` | Réactiver ; Révoquer | `reactivateDevice` ; `revokeDevice` |
  | `REVOKED` | aucune ; mention « révocation définitive » | — |

  Autre valeur de statut inconnue : aucune action. Chaque bouton aussi conditionné par `canCall(roles, op)`
  (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`).
- **Révocation** : dialogue en mode `destructive` (bouton de confirmation destructeur) avec un avertissement visible
  avant toute saisie : « définitif ; les jetons du terminal sont refusés dès la requête suivante ; pour le réutiliser,
  il faudra le ré-enrôler avec un nouveau code ». Une case « J'ai compris » n'est pas exigée par le contrat : ne pas
  l'ajouter ; l'avertissement et le bouton destructeur suffisent.
- **Codes à afficher** : `409 CONFLICT_STATE` (statut de départ non permis : recharger la fiche et montrer le statut
  réel) ; `404 NOT_FOUND` (autre prestataire ou hors périmètre) ; `403 FORBIDDEN` ; `400 VALIDATION_FAILED`
  (motif, sous le champ) ; `401 REAUTH_REQUIRED` géré par `useWrite`.
- **Validation** : après succès, la fiche montre le nouveau statut rendu par l'API (pas de calcul local) et les
  actions se recomposent ; la liste `devices` reflète le statut après invalidation.

## Subtask T027 — Messages et tests des terminaux

- **Messages** : libellés des trois actions, titres, résumés, avertissement de révocation, messages des codes
  ci-dessus, mention « définitif » ; FR et EN, mêmes clés.
- **Tests** (`test/ui/devices/device-actions.test.tsx`, `devices.test.tsx` mis à jour : la fiche n'est plus « sans
  action ») : cas minimum :
  - `ACTIVE` : suspendre envoie `{ reason }` (≥ 10) à `suspendDevice` ; motif de 9 caractères bloqué ;
  - `SUSPENDED` : réactiver ; `REVOKED` : aucun bouton d'action ;
  - révoquer : dialogue destructeur, avertissement présent, un seul appel, clé stable au rejeu ;
  - `409 CONFLICT_STATE` : fiche rechargée, statut réel affiché ;
  - rôle sans droit (`CASHIER`) : aucune action ; le niveau NFC reste un badge, jamais une action ;
  - `REAUTH_REQUIRED` : `ReauthPrompt`, reprise avec la même clé et le même motif.

## Points de sécurité

- La révocation est définitive : l'avertissement est affiché **avant** la saisie du motif et le bouton est
  `destructive` ; le motif est tracé par l'API (historique et audit), il ne contient pas de donnée personnelle
  attendue : ne pas le journaliser côté client.
- Aucun droit accordé côté client : un `ORGANIZER_ADMIN` qui vise le terminal d'un autre organisateur reçoit `404`/`403`
  de l'API ; l'écran l'affiche tel quel (NFR-002).
- Le statut proposé vient de la dernière lecture ; une action sur un statut périmé échoue en `409` proprement.

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/devices` (série ; ne lance pas la batterie complète, elle l'est une fois
avant la PR). `renderWithShell` (`test/ui/support`) avec `jest.mock('@/lib/api/bff-client')` ; `useWrite` reste réel.
Chaque test d'écriture vérifie : le corps envoyé, la **même** clé d'idempotence sur un second envoi, le message du
code d'erreur en FR puis en EN, l'action absente pour un rôle sans droit.

## Definition of Done

- Tests du lot verts ; `i18n-keys` vert ; `npx tsc --noEmit`, eslint et prettier (100 colonnes) propres sur les
  fichiers du lot.
- Aucun fichier hors `owned_files` modifié (sinon, le dire dans la note du lot) ; aucune opération ajoutée au relais.
- Compte rendu du lot : champs du contrat incertains, écarts constatés, tout écart de sécurité (règle 1 du projet :
  décrit au porteur avant d'être codé, jamais en silence).

## Ce que le relecteur doit casser

- Révoquer un terminal `REVOKED` ; réactiver un `REVOKED` ; suspendre un `SUSPENDED` : bouton présent ou erreur
  incompréhensible ?
- Motif de 9, de 10 espaces, de 501 caractères.
- Dialogue de révocation sans avertissement, ou avertissement apparaissant après la saisie ; bouton non destructeur.
- Double clic ; second envoi après coupure : une seule écriture (même clé) ? Clé réutilisée à tort pour une
  seconde action sur le même terminal ?
- Statut rendu par un calcul local plutôt que par la réponse ; liste non rafraîchie.
- Texte absent en EN ; une action ajoutée au niveau NFC.

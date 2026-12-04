---
work_package_id: WP05
title: Décision des demandes à deux personnes (US1)
dependencies: [WP04]
requirement_refs:
- FR-001
- FR-002
- FR-003
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: fbacbf5d298d2019bf7bb8a7b83bacaf1957c0f8
created_at: '2026-12-04T15:47:08.113573+00:00'
subtasks: [T023, T024, T025]
phase: Phase 2 - Familles d'écritures
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/approvals/
create_intent:
- apps/back-office/src/features/approvals/decision-panel.tsx
- apps/back-office/src/features/approvals/use-decision.ts
- apps/back-office/test/ui/approvals/decision.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/approvals/**
- apps/back-office/src/app/[locale]/(staff)/approvals/**
- apps/back-office/test/ui/approvals/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — Décision des demandes à deux personnes

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 (`useWrite`, `WriteDialog`, `ReauthPrompt`) et §5 ;
- `<M>/contracts/bff-operations.md` : lignes « Décision (US1) » ; `<M>/data-model.md` § « États pilotés » (demande) ;
- `<M>/spec.md` : US1, FR-001 à FR-003, FR-016 à FR-018, cas limites de la décision ;
- `packages/contracts/openapi.yaml` : opérations `approveApprovalRequest`, `rejectApprovalRequest` ; schémas
  `ApprovalRequest`, `ApprovalDecision`, `ApprovalRejection`, `ApprovalRequestStatus`, `StaffProfile` ;
- code à étendre : `<A>/src/features/approvals/{approval-detail,approvals-screen,messages}.tsx|ts`,
  `<A>/src/lib/staff/staff-context.tsx` (`useStaff().profile.user_id`).

## Objective

Une personne habilitée approuve ou refuse une demande à deux personnes en attente depuis la fiche de la demande
(`approvals/[approvalRequestId]`, existante, lecture seule au premier lot). Le refus exige une note. Aucune action
n'est proposée à l'auteur de la demande ; si la demande n'est plus en attente, la personne est prévenue et voit
l'état réel. Parcours cible : SC-001 (moins d'une minute) et SC-002 (0 décision par l'auteur).

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP04 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-ecritures-01M90MS5`.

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

## Subtask T023 — Panneau de décision (approuver, refuser + note)

- **But** : sur la fiche, quand `status = PENDING` et non expirée (`expires_at` > maintenant), un panneau propose
  « Approuver » (`approveApprovalRequest`) et « Refuser » (`rejectApprovalRequest`), chacun dans un `WriteDialog`.
- **Fichiers** : `decision-panel.tsx` (nouveau), `use-decision.ts` (nouveau, enveloppe `useWrite` + invalidation de
  `['getApprovalRequest', id]` et de la liste), `approval-detail.tsx` (monte le panneau, retire la mention
  `readOnly`), `messages.{fr,en}.json`.
- **Approuver** : corps optionnel `{ note }` (≤ 2000 car.) ; le dialogue résume l'action, l'objet visé et le
  `payload` figé (rendu texte, jamais `dangerouslySetInnerHTML`). Le valideur n'est jamais envoyé (c'est le `sub` de
  la session côté API).
- **La réponse est `200` dans deux cas** : `EXECUTED` **ou** `FAILED`. Afficher le résultat selon `status` :
  `EXECUTED` (résultat, transaction écrite) ; `FAILED` (`failure_code`, `failure_reason` ; « une demande échouée ne se
  rejoue pas, l'auteur en crée une nouvelle »). Ne jamais présenter `FAILED` comme un succès.
- **Refuser** : corps `{ note }`, **note obligatoire, 5 à 2000 caractères** (`ApprovalRejection`) ; champ marqué
  obligatoire, bouton de confirmation désactivé sous 5 caractères ; la réponse porte `REJECTED` et rien n'est exécuté.
- **Codes à afficher** (via `messageForFailure`, clés propres dans `messages.*`) : `409 APPROVAL_INVALID` (demande
  expirée, déjà décidée ou décidée par son auteur) ; `403 FORBIDDEN` (rôle insuffisant pour l'action de la demande) ;
  `404 NOT_FOUND` ; `400 VALIDATION_FAILED` (note) ; `401 REAUTH_REQUIRED` géré par `useWrite`.
- **Validation** : boutons visibles seulement si `canCall(roles,'approveApprovalRequest')` /
  `canCall(roles,'rejectApprovalRequest')` ; le panneau n'ouvre aucun dialogue si la demande n'est pas `PENDING`.

## Subtask T024 — Jamais à l'auteur ; demande décidée ailleurs ou expirée

- **But** (FR-002, FR-003) : aucune action de décision pour l'auteur ; état à jour quand la demande a changé.
- **Auteur** : comparer `request.requested_by` à `useStaff().profile.user_id` (champ `StaffProfile.user_id`). Égalité :
  le panneau est remplacé par la phrase « Vous avez créé cette demande ; une autre personne doit la décider »
  (aucun bouton). **Incertitude à signaler dans la note du lot** : le contrat nomme `requested_by` « `sub` de la
  session » et le profil `user_id` ; on les suppose égaux (même UUID), à confirmer sur l'API partagée. Si le profil ne
  devait pas exposer le même identifiant, masquer seulement d'après ce qui est disponible : l'API refuse de toute façon
  (`409 APPROVAL_INVALID`), et ce refus doit rester lisible ; ne pas en conclure un droit côté client.
- **Décidée ailleurs ou expirée** : `status` ≠ `PENDING` (ou `expires_at` dépassée) : pas de boutons, bandeau d'état
  (décidée par qui, quand, note, résultat). `409 APPROVAL_INVALID` après un clic : fermer le dialogue, **recharger**
  la demande (`refetch`) et afficher l'état rendu ; un `410` éventuel est traité comme `409` (le contrat ne le
  déclare pas : le signaler s'il est observé).
- **Statuts** : le contrat déclare `PENDING`, `APPROVED` (transitoire), `REJECTED`, `EXPIRED`, `EXECUTED`, `FAILED`.
  Les libellés existants (`status.*`) doivent couvrir ces six valeurs ; toute valeur inconnue s'affiche en clé brute.
- **Liste** (`approvals-screen.tsx`) : ajouter, sans changer la lecture, un repère « créée par vous » (même
  comparaison) pour aider l'orchestration de la démonstration.
- **Validation** : l'auteur ne voit jamais de bouton, même si ses rôles sont suffisants ; la demande rechargée après
  `409` montre le nouvel état sans rechargement de page.

## Subtask T025 — Messages et tests

- **Messages** : titres, résumés, libellés « note (obligatoire) », codes d'erreur propres à la décision, états finaux,
  phrase de l'auteur ; FR et EN, mêmes clés.
- **Tests** (`test/ui/approvals/decision.test.tsx`, et mise à jour de `approvals.test.tsx` : plus de mention « lecture
  seule ») : cas minimum :
  - B (autre `user_id`) approuve : `bffPost('approveApprovalRequest', …)` appelé une fois, clé stable sur rejeu ;
  - A (`user_id` = `requested_by`) : aucun bouton, aucun appel ;
  - refus : note de 4 caractères bloquée, 5 acceptée ; note envoyée dans le corps ;
  - réponse `FAILED` : code et raison affichés, pas de message de succès ;
  - `409 APPROVAL_INVALID` : demande rechargée (second `bffGet`), état affiché ;
  - rôle sans `approveApprovalRequest` : aucun bouton ;
  - `REAUTH_REQUIRED` : `ReauthPrompt` affiché, reprise avec la même clé.

## Points de sécurité

- Aucun droit accordé côté client : masquer l'action pour l'auteur est un confort ; le refus `409 APPROVAL_INVALID`
  de l'API fait foi (NFR-002). Un test prouve que le bouton absent n'est pas la seule barrière : l'appel direct
  reçoit le refus de l'API simulée et l'écran l'affiche.
- Le `payload` d'une demande est un contenu libre de l'API : rendu en texte, jamais en HTML.
- Pas de `sub` ni de `user_id` dans une URL ni un journal. Pas d'acceptation silencieuse d'un `FAILED`.

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/approvals` (série ; ne lance pas la batterie complète, elle l'est une fois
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

- Ouvrir une demande dont `requested_by` = soi : un bouton, un raccourci clavier ou un dialogue déjà monté
  permettent-ils de décider ? Changer `user_id` du profil après chargement.
- Refuser avec une note de 4, de 5 espaces, de 2001 caractères ; approuver avec une note de 2001.
- Double clic sur « Approuver » : un seul `bffPost` ? Rejeu après `REAUTH_REQUIRED` : même clé ?
- `FAILED` présenté comme réussi ; `payload` rendu en HTML ; statut inconnu qui casse l'écran.
- `409 APPROVAL_INVALID` sans rechargement ; demande expirée côté client mais `PENDING` côté API (horloge).
- Clé de message absente en EN ; texte en dur dans le composant.

---
work_package_id: WP07
title: Bracelets, liste, fiche et quatre actions (US2)
dependencies: [WP04]
requirement_refs:
- FR-005
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: c8f7bc1b8f0715ca5ef8c1d9413c38911ee4e585
created_at: '2026-12-04T15:48:30.811240+00:00'
subtasks: [T028, T029, T030]
phase: Phase 2 - Familles d'écritures
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/media/
create_intent:
- apps/back-office/src/features/media/media-list.tsx
- apps/back-office/src/features/media/media-detail.tsx
- apps/back-office/src/features/media/media-actions.tsx
- apps/back-office/src/features/media/use-media-action.ts
- apps/back-office/src/features/media/messages.ts
- apps/back-office/src/features/media/messages.fr.json
- apps/back-office/src/features/media/messages.en.json
- apps/back-office/src/app/[locale]/(staff)/media/page.tsx
- apps/back-office/src/app/[locale]/(staff)/media/[mediaId]/page.tsx
- apps/back-office/test/ui/media/media.test.tsx
- apps/back-office/test/ui/media/media-actions.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/media/**
- apps/back-office/src/app/[locale]/(staff)/media/**
- apps/back-office/test/ui/media/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 — Bracelets

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 et §5 ; `<M>/contracts/bff-operations.md` : lignes « Bracelets (US2) » ;
- `<M>/data-model.md` § « États pilotés » (bracelet) ; `<M>/spec.md` : US2, FR-005, FR-016 à FR-018 ;
- `packages/contracts/openapi.yaml` : `listMedia`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`,
  `recoverMedia`, `requestMediaReinstatement` ; schémas `MediaAdmin`, `MediaAdminDetail`, `MediaReason`,
  `MediaStatus`, `ApprovalRequest` (réponse `202` `ApprovalRequestAccepted`) ;
- modèles d'écran à imiter : `<A>/src/features/devices/{devices-screen,device-detail}.tsx`,
  `<A>/src/lib/api/use-cursor-list.ts`, `<A>/src/components/{data-table,load-more,page-header}.tsx`.

## Objective

Le personnel parcourt les bracelets du prestataire (filtre par lot et par statut), ouvre la fiche (état, lot,
caution, portefeuilles, historique des statuts) et agit : liste noire, déclaration de perte, récupération, demande de
réintégration (demande à deux personnes). Deux pages nouvelles : `media` et `media/[mediaId]`. Le menu est ajouté par
WP12 (ne pas toucher `nav.ts`).

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP04 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-ecritures-01M90MS5`.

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

## Subtask T028 — Liste et fiche des bracelets

- **But** : lecture filtrée, puis fiche.
- **Fichiers** : `media-list.tsx`, `media-detail.tsx`, `messages.ts` (même forme que `devices/messages.ts`),
  `messages.{fr,en}.json`, les deux `page.tsx` (enveloppés dans `RequireOperation` : `listMedia` pour la liste,
  `getMediaAdmin` pour la fiche).
- **Liste** : `useCursorList('listMedia', { operator_id, batch_id, status })`, `operator_id` pris de
  `useStaff().operatorId` (vide pour la plateforme : message « sans prestataire », aucun appel). Filtres : champ
  `batch_id` (UUID ; message avant tout appel si mal formé) et statut (énumération `MediaStatus` :
  `PERSONALIZED, ISSUED, ACTIVE, SUSPENDED, REPLACED, BLACKLISTED, RELEASED, RETIRED, DESTROYED`), reflétés dans
  `?batch_id=&status=`. Colonnes : identifiant court, type (`kind`), statut (badge), lot (`batch_id` court,
  `batch_kind`), événement, caution (`deposit_status`, `deposit_held`). Ligne → `/{l}/media/{media_id}`. Pagination
  par `load-more`.
- **Fiche** : `getMediaAdmin({ operator_id, media_id })` ; champs de `MediaAdmin` (statut, type, lot, événement,
  caution, code de rattachement présent/utilisé, portefeuilles avec `spendable` en UV via `Uv`, lien vers la vue
  portefeuille de la recherche si `canCall(roles,'getWalletOverview')`), puis `status_history` (de, vers, motif,
  acteur, valideur, date), du plus récent au plus ancien. L'API ne rend ni UID, ni identité, ni mot de passe : ne
  rien afficher d'autre.
- **Validation** : filtres reportés dans l'URL (sans donnée personnelle), liste vide : état vide traduit, 404 :
  `NotFound` du shell.

## Subtask T029 — Actions sur un bracelet

- **But** : quatre actions dans `media-actions.tsx` + `use-media-action.ts` (enveloppe `useWrite`, invalidation de
  `['getMediaAdmin', id]` et de la liste ; la réponse `MediaAdmin` met la fiche à jour).
- **Corps** : `blacklistMedia`, `reportMediaLost`, `requestMediaReinstatement` prennent `MediaReason` :
  `{ reason }`, **1 à 500 caractères, aucun autre champ** (`additionalProperties: false` : n'envoyer que `reason`).
  `recoverMedia` n'a **aucun corps** : `bffPost` sans corps (`body: 'none'`), clé d'idempotence quand même ; le
  dialogue de confirmation n'a pas de champ motif.

  | Action | Opération | Rôles (`x-roles`) | Statut de départ affiché (confort) |
  |---|---|---|---|
  | Liste noire | `blacklistMedia` | `SUPERVISOR` | `ACTIVE`, `ISSUED`, `SUSPENDED` |
  | Déclarer perdu | `reportMediaLost` | `SUPERVISOR`, `CASHIER` | `ACTIVE`, `ISSUED` |
  | Récupéré | `recoverMedia` | `SUPERVISOR`, `CASHIER` | `SUSPENDED` |
  | Demander la réintégration | `requestMediaReinstatement` | `SUPERVISOR` | `BLACKLISTED` |

  La colonne de statut est une **hypothèse d'affichage** : le contrat ne liste pas les départs permis (`409` si
  refusé). À signaler dans la note du lot ; si doute, proposer l'action et laisser l'API répondre `409`.
- **Récupération** : afficher, avant la confirmation, la règle du réglage `lost_media_policy` de l'événement
  (`REACTIVATE` : redevient `ACTIVE` ; `END_OF_LIFE` : `RETIRED`) sous forme de phrase générale (la valeur de
  l'événement n'est pas lue ici) ; le statut rendu par l'API fait foi à l'écran ensuite.
- **Réintégration** : réponse `202` = **demande à deux personnes créée** (`PENDING`), rien ne change tant qu'une
  autre personne n'approuve pas. Afficher « Demande créée » avec le lien vers `/{l}/approvals/{approval_request_id}`
  (voir `Location`/corps) ; le statut du bracelet **ne change pas** à l'écran. Si la demande échoue ensuite
  (`FAILED` : bracelet plus en liste noire), c'est l'écran des demandes qui le montre.
- **Codes à afficher** : `409 CONFLICT_STATE` (statut non permis : recharger la fiche) ; `404 NOT_FOUND` ; `403
  FORBIDDEN` ; `400 VALIDATION_FAILED` (motif sous le champ) ; `401 REAUTH_REQUIRED` géré par `useWrite`.
- **Validation** : chaque bouton masqué si `canCall` faux ; liste noire en dialogue `destructive`.

## Subtask T030 — Messages et tests des bracelets

- **Messages** : libellés des statuts (clé brute si inconnu), colonnes, filtres, actions, résumés, phrases de
  politique de perte, « demande créée » avec lien, codes d'erreur ; FR et EN, mêmes clés.
- **Tests** (`media.test.tsx`, `media-actions.test.tsx`) : cas minimum :
  - liste : `listMedia` appelé avec `operator_id`, `batch_id`, `status` ; `batch_id` invalide : aucun appel ;
  - fiche : historique rendu ; aucun champ d'identité ;
  - perte puis récupération : corps `{ reason }` pour la perte, **aucun corps** pour la récupération ;
  - réintégration : `202` → lien vers la demande, statut du bracelet inchangé ;
  - `SUPERVISOR` voit liste noire et réintégration, `CASHIER` non ; `409` recharge la fiche ;
  - `REAUTH_REQUIRED` : reprise avec la même clé.

## Points de sécurité

- Le bracelet n'expose ni UID, ni identité, ni empreinte : l'écran n'ajoute rien (aucune recherche par UID ici).
- Aucun droit accordé côté client ; la réintégration n'est jamais faite par l'écran (demande à deux, ADR-74).
- Le motif libre peut contenir des informations sensibles : jamais dans l'URL, la console ni un stockage.

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/media` (série ; ne lance pas la batterie complète, elle l'est une fois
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

- Un corps envoyé à `recoverMedia` ; un champ en plus du motif (`additionalProperties: false`).
- Réintégration affichée comme déjà effective ; bracelet qui change de statut avant approbation.
- Motif vide, de 501 caractères ; double clic ; rejeu après `REAUTH_REQUIRED` avec une nouvelle clé.
- `batch_id` mal formé qui part à l'API ; filtre de statut inconnu ; plateforme sans `operatorId`.
- Un `CASHIER` qui voit la liste noire ; un `SUPERVISOR` qui ne voit pas la perte.
- Une donnée d'identité ou un UID affiché ; un lien qui sort de `/{l}/approvals/`.

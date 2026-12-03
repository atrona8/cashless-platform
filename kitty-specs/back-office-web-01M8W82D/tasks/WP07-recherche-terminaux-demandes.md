---
work_package_id: WP07
title: Écrans recherche, terminaux, modèles de téléphone, demandes à deux personnes (US5, US6, US7)
dependencies: [WP05]
requirement_refs:
- FR-008
- FR-009
- FR-010
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: 9149e59a4c22304a100a32855153698758b06490
created_at: '2026-12-03T00:08:44.740905+00:00'
subtasks: [T035, T036, T037, T038, T039]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/search/
create_intent:
- apps/back-office/src/features/search/messages.fr.json
- apps/back-office/src/features/search/messages.en.json
- apps/back-office/src/features/devices/messages.fr.json
- apps/back-office/src/features/devices/messages.en.json
- apps/back-office/src/features/approvals/messages.fr.json
- apps/back-office/src/features/approvals/messages.en.json
- apps/back-office/src/app/[locale]/(staff)/search/page.tsx
- apps/back-office/src/app/[locale]/(staff)/devices/page.tsx
- apps/back-office/src/app/[locale]/(staff)/devices/[deviceId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/phone-models/page.tsx
- apps/back-office/src/app/[locale]/(staff)/approvals/page.tsx
- apps/back-office/src/app/[locale]/(staff)/approvals/[approvalRequestId]/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/search/**
- apps/back-office/src/features/devices/**
- apps/back-office/src/features/approvals/**
- apps/back-office/src/app/[locale]/(staff)/search/**
- apps/back-office/src/app/[locale]/(staff)/devices/**
- apps/back-office/src/app/[locale]/(staff)/phone-models/**
- apps/back-office/src/app/[locale]/(staff)/approvals/**
- apps/back-office/test/ui/search/**
- apps/back-office/test/ui/devices/**
- apps/back-office/test/ui/approvals/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 — Recherche, terminaux, modèles, demandes

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 (briques de la coquille, **à utiliser telles quelles**) et §5 ;
- `<M>/contracts/bff-operations.md` : lignes US5, US6, US7 ; `<M>/data-model.md` « Règles d'affichage » ;
- `<M>/spec.md` : US5, US6, US7, FR-008 à FR-010, cas limites ;
- `docs/passation-11b/note-equipes.md` §1, §3, §5, §6 (recherche, `429`, numéro masqué, niveau NFC) ;
- `docs/DOSSIER-DESIGN-BACKOFFICE.md` : sections recherche, terminaux, demandes seulement ;
- types générés : `MediaSearchResult`, `WalletOverview`, `CustomerSearchResult`, `DevicePage`, `DeviceAdminDetail`,
  page des modèles de téléphone, `ApprovalRequest`.

## Objective

Le personnel retrouve un bracelet, un portefeuille ou un client par son numéro (affiché masqué) ; le prestataire suit
ses terminaux (statut, modèle, niveau NFC signalé, jamais bloquant) et la liste des modèles ; la personne habilitée
voit les demandes à deux personnes (lecture seule, approbation au second lot).

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`). Dépend de WP05 :
  `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline` dans la lane.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- **Données personnelles** (fiche commune) : le numéro saisi va dans le **corps** de `searchCustomerByPhone`, jamais
  dans l'URL, l'historique, un journal, `localStorage`, ni la clé d'une requête react-query (utilise `useMutation`,
  pas `useQuery`, pour cette recherche) ; le champ est vidé après la réponse ; seul `masked_phone` s'affiche.
- Recherche de bracelet : **un seul** critère (`nfc_uid` ou `printed_code`), choisi par un sélecteur ; réponse de 0 ou
  1 élément ; liste vide → « aucun bracelet trouvé » (un code inconnu ou d'un autre prestataire donne le même
  résultat, voulu).
- Aucune action d'écriture : pas de suspension, révocation, approbation, rejet, ni édition de modèle (second lot).
- Niveau NFC : `TOLERATED` → badge avertissement ; `UNTESTED` → badge neutre « non testé » ; jamais de blocage ni
  d'action proposée (note 11b §6).

## Subtask T035 — Recherche

- Route `/{l}/search` (onglets par `?tab=media|wallet|customer`, onglet masqué si `!can(op)`) :
  - **Bracelet** (`searchMedia`) : sélecteur « UID NFC » / « code imprimé », champ, résultat : statut, numéro
    imprimé, événement, soldes (`paid_balance`, `promo_balance` en UV), caution, lien « portefeuille » →
    `?tab=wallet&walletId=…` si `wallet_id` et `can('getWalletOverview')`.
  - **Portefeuille** (`getWalletOverview`, identifiant UUID saisi ou reçu par `walletId`) : statut, soldes (UV), caution,
    bracelets, `customer_ref` (masqué tel que rendu). UUID mal formé → message avant tout appel.
  - **Client** (`searchCustomerByPhone`) : champ E.164 (`+` et 8 à 15 chiffres ; message si invalide, aucun appel),
    résultat : `masked_phone`, portefeuilles (liens vers l'onglet portefeuille). `429` → message avec le délai
    (`retryAfterSeconds`) et bouton désactivé jusqu'à la fin du délai (US5 scénario 2).

## Subtask T036 — Terminaux

- Route `/{l}/devices?eventId=` : `useCursorList('listDevices', { event_id, status })` ; colonnes : numéro de série
  ou nom (selon `DevicePage`), statut, modèle (`device_model.manufacturer` + `model`), niveau NFC (badge),
  dernier battement si présent, événement. Ligne → `/{l}/devices/{device_id}`.
- Fiche `/{l}/devices/[deviceId]` : `getDevice`, champs de `DeviceAdminDetail` utiles (statut, mode, modèle, niveau
  NFC, dates), sans action.

## Subtask T037 — Modèles de téléphone

- Route `/{l}/phone-models` : `useCursorList('listPhoneModels')` ; colonnes : fabricant, modèle, niveau
  (`RECOMMENDED` badge ok, `TOLERATED` badge avertissement), date de mesure. Lecture seule.

## Subtask T038 — Demandes à deux personnes

- Route `/{l}/approvals` : `useCursorList('listApprovalRequests', { status: 'PENDING' par défaut, action })` ; filtre
  de statut (valeurs de l'énumération) ; colonnes : action (libellé traduit, clé brute si inconnue), auteur
  (`requested_by`, identifiant court), demandée le, échéance (`expires_at`, avec « expire dans {h} h » si en attente),
  statut. Ligne → `/{l}/approvals/{approval_request_id}`.
- Fiche : tous les champs de `ApprovalRequest` ; `payload` rendu en liste clé/valeur (JSON lisible, pas d'exécution
  de contenu) ; mention « l'approbation se fera dans une prochaine version ». **Aucun bouton** approuver/rejeter.

## Subtask T039 — Tests

- `test/ui/search/*.test.tsx`, `test/ui/devices/*.test.tsx`, `test/ui/approvals/*.test.tsx` avec `renderWithShell`
  et `jest.mock('@/lib/api/bff-client')`. Cas minimum :
  - bracelet : un seul critère envoyé ; vide → « aucun bracelet » ; lien vers le portefeuille ;
  - client : numéro dans le **corps** de `bffPost` (et absent de `window.location`, de `bffGet`, des clés de
    requête) ; champ vidé après la réponse ; `masked_phone` affiché ; 429 → délai affiché, bouton désactivé ;
    numéro invalide → aucun appel ; onglet client absent pour un rôle sans `searchCustomerByPhone` ;
  - terminaux : badge `TOLERATED` et `UNTESTED`, aucune action ;
  - demandes : liste `PENDING` par défaut, échéance affichée, fiche sans bouton d'approbation.

## Definition of Done

- Tests du lot verts ; `i18n-keys` vert ; typecheck, eslint, prettier propres. Captures si l'environnement de démo
  est disponible (sinon, dis-le).

## Reviewer guidance

- Tente : le numéro de téléphone dans une URL, une clé de cache, un journal, ou resté dans le champ ; une recherche
  approchée ; deux critères de bracelet envoyés ; une action d'écriture sur un terminal ou une demande ; un terminal
  « bloqué » à cause de son niveau NFC ; un `payload` rendu en HTML brut (`dangerouslySetInnerHTML`).

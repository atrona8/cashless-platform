---
work_package_id: WP10
title: Configurations PSP, brouillon et demande de changement (US4)
dependencies: [WP04]
requirement_refs:
- FR-009
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: c9fe3c67b7a706564f2a9b766bc29874005f2e7f
created_at: '2026-12-04T15:58:53.721052+00:00'
subtasks: [T038, T039, T040]
phase: Phase 2 - Familles d'écritures
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/psp/
create_intent:
- apps/back-office/src/features/psp/psp-home.tsx
- apps/back-office/src/features/psp/psp-list.tsx
- apps/back-office/src/features/psp/psp-detail.tsx
- apps/back-office/src/features/psp/create-psp-dialog.tsx
- apps/back-office/src/features/psp/change-request-dialog.tsx
- apps/back-office/src/features/psp/messages.ts
- apps/back-office/src/features/psp/messages.fr.json
- apps/back-office/src/features/psp/messages.en.json
- apps/back-office/src/app/[locale]/(staff)/psp/page.tsx
- apps/back-office/src/app/[locale]/(staff)/psp/[organizerId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/psp/config/[pspConfigId]/page.tsx
- apps/back-office/test/ui/psp/psp.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/psp/**
- apps/back-office/src/app/[locale]/(staff)/psp/**
- apps/back-office/test/ui/psp/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP10 — Configurations PSP

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 et §5 ; `<M>/contracts/bff-operations.md` : lignes « PSP (US4) » ;
- `<M>/data-model.md` : « Configuration PSP » ; `<M>/spec.md` : US4 (partie PSP), FR-009, FR-016 à FR-018 ;
- `packages/contracts/openapi.yaml` : `listPspConfigurations`, `getPspConfiguration`, `createPspConfiguration`,
  `requestPspConfigurationChange`, `listOrganizers` ; schémas `PspConfiguration`, `PspConfigurationCreate`,
  `PspProvider`, `PspConfigurationProvider`, `ApprovalRequest` (`202`).

## Objective

Le prestataire liste les configurations PSP d'un organisateur, crée un brouillon (`DRAFT`), puis demande son
activation (avec une référence de conformité) ou la suspension d'une configuration active. Ces changements sont des
**demandes à deux personnes** : l'écran ne change jamais le statut lui-même et renvoie vers la demande créée.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP04 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission back-office-ecritures-01M90MS5`.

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

## Subtask T038 — Liste et fiche des configurations PSP

- **Pages** : `psp` (choix de l'organisateur par `listOrganizers({ operator_id })`, `ORGANIZER_ADMIN` voit le sien),
  `psp/[organizerId]` (liste), `psp/config/[pspConfigId]` (fiche).
- **Liste** : `useCursorList('listPspConfigurations', { organizer_id })` ; colonnes : moyen (`method`), fournisseur
  (`provider`), statut (`DRAFT` neutre, `ACTIVE` ok, `SUSPENDED` avertissement), défaut (`is_default`), version,
  valide depuis. Ligne → `/{l}/psp/config/{psp_config_id}`.
- **Fiche** : `getPspConfiguration({ psp_config_id })` ; champs de `PspConfiguration` : titulaire des fonds
  (`holder_party_id`), `compliance_ref`, dates, `created_by`, `approved_by`, version. **`secret_ref`** : rendu par
  l'API au seul `OPERATOR_ADMIN` ; l'afficher tel quel s'il est présent, **ne rien déduire s'il est `null` ou absent**
  (pas de message « masqué par vous »). C'est une référence, jamais un secret ; ne pas le copier ailleurs que dans
  l'affichage.
- **Validation** : accès par `RequireOperation` (`listPspConfigurations`, `getPspConfiguration`) ; `404` : `NotFound`.

## Subtask T039 — Création d'un brouillon et demande de changement

- **Créer un brouillon** (`createPspConfiguration`, `OPERATOR_ADMIN`, `WriteDialog` à formulaire) : corps
  `PspConfigurationCreate` : `method`, `provider` (compatibles : Wave ↔ `WAVE`, Orange Money ↔ `ORANGE_MONEY`, PayDunya
  ou Stripe ↔ `CARD`, relire l'énumération du contrat), `holder_party_id` (UUID), `secret_ref` motif
  `^psp/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$`, `is_default` (défaut `false`), `valid_from`, `valid_until` (optionnels).
  Aucun autre champ. Réponse `201` : lien vers la fiche.
  - Le champ `secret_ref` porte une **référence** vers le coffre ; aide visible « ne saisissez jamais un secret » ; une
    valeur qui ne correspond pas au motif est refusée avant l'envoi ; le `422 VALIDATION_FAILED` de l'API (valeur qui
    ressemble à un secret, fournisseur incompatible) s'affiche sous le champ `secret_ref` ou `provider`.
  - La valeur saisie n'est ni journalisée ni conservée après l'envoi (champ vidé).
- **Demander un changement** (`requestPspConfigurationChange`, `OPERATOR_ADMIN`) : corps `{ status, compliance_ref }`
  (aucun autre champ ; le serveur lit version, prestataire et événement en base) :
  - `ACTIVE` (depuis `DRAFT` ou `SUSPENDED`) : `compliance_ref` **obligatoire** (1 à 200 caractères) ;
  - `SUSPENDED` (depuis `ACTIVE`) : pas de `compliance_ref` (ne pas l'envoyer) ; dialogue `destructive`.
  Boutons selon le statut courant (confort) : `DRAFT` → Demander l'activation ; `SUSPENDED` → Demander la
  réactivation ; `ACTIVE` → Demander la suspension.
- **Réponse `202`** = demande à deux personnes `PENDING` : afficher « Demande créée » avec le lien
  `/{l}/approvals/{approval_request_id}` ; le statut de la configuration **ne change pas** à l'écran avant
  l'approbation d'une autre personne.
- **Codes** : `409 CONFLICT_STATE` (transition impossible : recharger la fiche) ; `422 VALIDATION_FAILED` ;
  `404` (autre prestataire) ; `403` ; `400` ; `401 REAUTH_REQUIRED` par `useWrite`.

## Subtask T040 — Messages et tests

- **Messages** : statuts, moyens, fournisseurs, aides de `secret_ref` et `compliance_ref`, résumés, « demande créée »,
  codes d'erreur ; FR et EN, mêmes clés.
- **Tests** (`test/ui/psp/psp.test.tsx`) : cas minimum :
  - liste filtrée par organisateur ; `secret_ref` affiché pour `OPERATOR_ADMIN`, absent sans message pour
    `ORGANIZER_ADMIN` ;
  - création : corps exact, `secret_ref` hors motif bloqué, `422` sous le champ, clé stable au rejeu ;
  - activation : `compliance_ref` vide bloqué ; suspension : `compliance_ref` **absent du corps** ;
  - `202` : lien vers la demande, statut de la fiche inchangé ; `409` recharge la fiche ;
  - `ORGANIZER_ADMIN` : aucune action d'écriture ; `REAUTH_REQUIRED` : reprise avec la même clé.

## Points de sécurité

- Aucun secret ne transite par le back-office : seulement une référence (`secret_ref`). Aucune saisie de clé API de
  PSP ; si l'API refuse une valeur « qui ressemble à un secret », ne pas répéter la valeur dans le message.
- Activation et suspension exigent une seconde personne (ADR-74) : le client ne simule jamais l'effet.
- Aucun droit accordé côté client ; `secret_ref` absent pour l'organisateur est une décision de l'API, pas du client.

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/psp` (série ; ne lance pas la batterie complète, elle l'est une fois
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

- Un `compliance_ref` envoyé avec `SUSPENDED` ; absent avec `ACTIVE` ; de 201 caractères.
- Un secret réel collé dans `secret_ref` : refusé avant l'envoi, jamais journalisé, champ vidé ensuite ?
- Statut qui change à l'écran après `202` ; bouton d'activation sur `ACTIVE` ; suspension sans dialogue destructeur.
- Un `ORGANIZER_ADMIN` qui voit un bouton d'écriture ou un `secret_ref` supposé.
- Fournisseur incompatible avec le moyen : erreur sous le bon champ ?
- Double clic ; rejeu ; messages EN manquants.

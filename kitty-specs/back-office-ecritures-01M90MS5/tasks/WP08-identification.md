---
work_package_id: WP08
title: Identification d'un festivalier et révocation (US3)
dependencies: [WP04]
requirement_refs:
- FR-006
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: 0bf124faeb97891683f97a805beacf127b4baa15
created_at: '2026-12-04T15:57:11.182723+00:00'
subtasks: [T031, T032, T033]
phase: Phase 2 - Familles d'écritures
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/kyc/
create_intent:
- apps/back-office/src/features/kyc/kyc-form.tsx
- apps/back-office/src/features/kyc/kyc-panel.tsx
- apps/back-office/src/features/kyc/revoke-kyc.tsx
- apps/back-office/src/features/kyc/use-kyc-write.ts
- apps/back-office/src/features/kyc/messages.ts
- apps/back-office/src/features/kyc/messages.fr.json
- apps/back-office/src/features/kyc/messages.en.json
- apps/back-office/test/ui/kyc/kyc.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/search/**
- apps/back-office/src/features/kyc/**
- apps/back-office/src/app/[locale]/(staff)/search/**
- apps/back-office/test/ui/search/**
- apps/back-office/test/ui/kyc/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP08 — Identification d'un festivalier

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 et §5 ; `<M>/contracts/bff-operations.md` : lignes « Identification (US3) » ;
- `<M>/data-model.md` § « États pilotés » (identification) ; `<M>/spec.md` : US3, FR-006, FR-016 à FR-018 ;
- `packages/contracts/openapi.yaml` : `createKycVerification`, `revokeKycVerification` ; schémas
  `KycVerificationCreate`, `KycVerification`, `WalletOverview`, `ApprovalRequest` (`202`) ;
- code à étendre : `<A>/src/features/search/{wallet-view,wallet-search,search-screen,messages}`.

## Objective

Depuis la vue portefeuille de la recherche, la personne habilitée enregistre l'identification d'un festivalier (pièce
contrôlée au guichet), puis, avec le rôle voulu, demande la révocation d'une identification avec un motif. Les
données de la pièce sont des données personnelles : elles ne vont que dans le corps de l'appel.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP04 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-ecritures-01M90MS5`.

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

## Subtask T031 — Identification depuis la vue portefeuille

- **But** : un bouton « Identifier » sur `wallet-view.tsx` ouvre un `WriteDialog` à formulaire.
- **Fichiers** : `kyc/kyc-form.tsx` (champs et validation), `kyc/use-kyc-write.ts` (enveloppe `useWrite`),
  `kyc/kyc-panel.tsx` (bouton, résultat), `wallet-view.tsx` (monte le panneau), messages.
- **Schéma exact** (`KycVerificationCreate`, à relire dans le contrat avant de coder) :
  `wallet_id` **ou** `customer_id` (exactement l'un : `oneOf`) ; `id_type` ∈ `NATIONAL_ID`, `PASSPORT`,
  `RESIDENCE_PERMIT`, `DRIVING_LICENCE`, `OTHER` ; `id_country` `^[A-Z]{2}$` ; `id_last4` `^[0-9A-Z]{1,4}$` (les 4
  derniers caractères du numéro, **jamais le numéro entier**) ; `id_expires_on` date `AAAA-MM-JJ`. Ici : envoyer
  `wallet_id` du portefeuille affiché (la vue n'expose pas `customer_id`).
- **Validation avant envoi** : mêmes motifs que le contrat (pays en majuscules : normaliser la saisie ; `id_last4`
  limité à 4, majuscules) ; date d'expiration déjà dépassée : avertir (le contrat ne l'interdit pas, l'API juge).
  Champ `id_last4` : `autocomplete="off"`, `inputMode` texte, pas de copie dans l'URL.
- **Codes à afficher** : `201` succès (résumé : statut `VERIFIED`, type, pays, expiration ; **jamais** `id_last4`
  relu dans un journal) ; `422 ACCOUNT_REQUIRED` (portefeuille anonyme sans client : « le festivalier doit avoir un
  compte ») ; `422 VALIDATION_FAILED` (erreur de champ sous le champ) ; `403 FORBIDDEN` (un agent ne peut pas identifier
  un client dont il est titulaire) ; `404 NOT_FOUND` ; `400 VALIDATION_FAILED` ; `401 REAUTH_REQUIRED` par `useWrite`.
- **Rôles** : bouton visible si `canCall(roles,'createKycVerification')` (`ORGANIZER_ADMIN`, `CASHIER`).

## Subtask T032 — Révocation d'une identification

- **But** : action « Révoquer l'identification » (`revokeKycVerification`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`).
- **Corps** : `{ reason }`, **minimum 10 caractères** (le contrat ne fixe pas de maximum ; plafonner l'affichage à 500
  par prudence et le dire dans la note). Dialogue `destructive` : « les plafonds non identifiés s'appliquent aux
  opérations suivantes de tous les portefeuilles du client ».
- **Réponse `202` = demande à deux personnes** (action `KYC_REVOCATION`, `PENDING`) : rien n'est révoqué avant
  l'approbation d'une autre personne. Afficher « Demande créée » avec le lien `/{l}/approvals/{approval_request_id}`
  (même présentation que le lot bracelets) ; ne jamais afficher « révoquée ».
- **Codes** : `409 CONFLICT_STATE` (déjà révoquée) ; `404` ; `403` ; `422` ; `401 REAUTH_REQUIRED` par `useWrite`.
- **Incertitude majeure à signaler dans la note du lot** : aucune des opérations de la liste fermée ne rend
  l'identifiant `kyc_verification_id` d'un festivalier (`WalletOverview` n'a ni cet identifiant ni `customer_id` ; il
  n'existe pas de liste d'identifications). Conduite : proposer la révocation **seulement** à partir de
  l'identification que la session vient de créer (réponse `201` conservée **en mémoire du composant**, jamais
  stockée) ou d'un identifiant saisi par la personne (UUID validé, champ vidé après envoi) ; ne **pas** ajouter
  d'opération ni lire un autre endroit. Cette limite est consignée par WP13/le porteur, pas tranchée ici.

## Subtask T033 — Messages et tests de l'identification

- **Messages** : libellés des cinq types de pièce, champs et aides (« 4 derniers caractères seulement »), codes
  d'erreur (`ACCOUNT_REQUIRED` en particulier), « demande créée » ; FR et EN, mêmes clés.
- **Tests** (`test/ui/kyc/kyc.test.tsx`, `search.test.tsx` mis à jour) : cas minimum :
  - identification : corps exact envoyé (`wallet_id`, `id_type`, `id_country`, `id_last4`, `id_expires_on`), clé
    stable au rejeu ; `id_last4` de 5 caractères ou minuscule : bloqué/normalisé ;
  - `ACCOUNT_REQUIRED` et `FORBIDDEN` : messages distincts ; erreur de champ sous le champ ;
  - **aucune donnée de pièce** dans `console.*` (espions sur `log/info/warn/error/debug`), `localStorage`,
    `sessionStorage`, `window.location` après envoi réussi **et** après échec ; champs vidés après la réponse ;
  - révocation : `202` → lien vers la demande, texte « révoquée » absent ; motif de 9 caractères bloqué ;
  - rôle sans `createKycVerification` / `revokeKycVerification` : actions absentes.

## Points de sécurité

- **Données personnelles (WP08 surtout)** : le corps KYC (type, pays, derniers caractères, expiration) n'est jamais
  écrit dans la console, un journal, `localStorage`, `sessionStorage`, l'URL, une clé de requête ni un état global ;
  il n'existe que le temps de l'envoi (état local du formulaire), vidé après la réponse. `useWrite` ne doit pas le
  mémoriser au-delà de l'envoi ; vérifier que `WriteDialog` ne l'inscrit pas dans un message d'erreur.
- Le relais ne journalise pas le corps (`createKycVerification` : « corps jamais journalisé ») : ne rien ajouter
  qui contredise cela côté client (pas de `console.error(err)` sur l'erreur brute).
- Aucun droit accordé côté client ; l'auto-identification (client dont l'agent est titulaire) est refusée par l'API.
- La révocation est une demande à deux : l'écran ne doit jamais laisser croire à un effet immédiat.

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/kyc` (série ; ne lance pas la batterie complète, elle l'est une fois
avant la PR). `renderWithShell` (`test/ui/support`) avec `jest.mock('@/lib/api/bff-client')` ; `useWrite` reste réel.
Chaque test d'écriture vérifie : le corps envoyé, la **même** clé d'idempotence sur un second envoi, le message du
code d'erreur en FR puis en EN, l'action absente pour un rôle sans droit.
Lancer aussi `npx jest test/ui/search` (le fichier `wallet-view.tsx` est modifié).

## Definition of Done

- Tests du lot verts ; `i18n-keys` vert ; `npx tsc --noEmit`, eslint et prettier (100 colonnes) propres sur les
  fichiers du lot.
- Aucun fichier hors `owned_files` modifié (sinon, le dire dans la note du lot) ; aucune opération ajoutée au relais.
- Compte rendu du lot : champs du contrat incertains, écarts constatés, tout écart de sécurité (règle 1 du projet :
  décrit au porteur avant d'être codé, jamais en silence).

## Ce que le relecteur doit casser

- Chercher le corps KYC dans la console, le stockage, l'URL, le DOM résiduel après fermeture du dialogue, un
  message d'erreur, le cache react-query (`queryKey`, `data`) ; formulaire rouvert : champs vides ?
- `id_last4` de 5 caractères, minuscule, vide ; `id_country` « sn » ou « SEN » ; `wallet_id` ET `customer_id` envoyés.
- Révocation affichée comme effective ; motif de 9 caractères ; lien vers une autre origine.
- Double clic ; rejeu après `REAUTH_REQUIRED` : même clé, mêmes champs, une seule identification ?
- Bouton visible pour un rôle sans droit ; messages EN manquants ; `ACCOUNT_REQUIRED` affiché en erreur générique.

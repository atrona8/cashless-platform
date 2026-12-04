---
work_package_id: WP09
title: Versions de configuration, table, aperçu, publication (US4)
dependencies: [WP04]
requirement_refs:
- FR-007
- FR-008
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: 673101c8eb9eed6e32ba4c0351e7a15b828d7ed3
created_at: '2026-12-04T15:58:12.312991+00:00'
subtasks: [T034, T035, T036, T037]
phase: Phase 2 - Familles d'écritures
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/config/
create_intent:
- apps/back-office/src/features/config/config-home.tsx
- apps/back-office/src/features/config/config-level.tsx
- apps/back-office/src/features/config/settings-table.tsx
- apps/back-office/src/features/config/diff.ts
- apps/back-office/src/features/config/diff-preview.tsx
- apps/back-office/src/features/config/levels.ts
- apps/back-office/src/features/config/use-publish.ts
- apps/back-office/src/features/config/messages.ts
- apps/back-office/src/features/config/messages.fr.json
- apps/back-office/src/features/config/messages.en.json
- apps/back-office/src/app/[locale]/(staff)/config/page.tsx
- apps/back-office/src/app/[locale]/(staff)/config/[level]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/config/[level]/[organizerId]/page.tsx
- apps/back-office/test/ui/config/config.test.tsx
- apps/back-office/test/ui/config/diff.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/config/**
- apps/back-office/src/app/[locale]/(staff)/config/**
- apps/back-office/test/ui/config/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP09 — Versions de configuration

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 et §5 ; `<M>/contracts/bff-operations.md` : lignes « Configuration (US4) » ;
- `<M>/research.md` **R-08** (décision de saisie) ; `<M>/data-model.md` : « Version de configuration » ;
- `<M>/spec.md` : US4, FR-007, FR-008, FR-016 à FR-018, cas limites de la configuration ;
- `packages/contracts/openapi.yaml` : `listPlatformConfigVersions`, `createPlatformConfigVersion`,
  `listOperatorConfigVersions`, `createOperatorConfigVersion`, `listOrganizers`, `listOrganizerConfigVersions`,
  `createOrganizerConfigVersion` ; schémas `ConfigVersion`, `ConfigVersionCreate`, `ConfigLevel`, `Organizer`, `Problem`
  (champ `violations`).

## Objective

Une personne habilitée pour un niveau (plateforme, prestataire, organisateur) ouvre la version en vigueur dans une
table préremplie, ajoute, modifie ou retire des réglages, voit un aperçu des différences (ajoutés, modifiés, retirés),
puis publie une nouvelle version. Chaque refus du serveur s'affiche en face du réglage concerné ; si une autre version
a été publiée depuis l'ouverture, la personne est prévenue.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP04 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-ecritures-01M90MS5`.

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

## Subtask T034 — Lecture de la version en vigueur par niveau

- **Pages** (interfaces §5) : `config` (choix du niveau, selon `canCall`), `config/[level]` avec `level` ∈
  `platform` | `operator`, et `config/organizer/[organizerId]`, réalisée par `config/[level]/[organizerId]/page.tsx`
  avec `level = organizer` (autre valeur : `NotFound`). Un niveau inconnu : `NotFound`.
- **Lecture** : `listPlatformConfigVersions` / `listOperatorConfigVersions({ operator_id })` /
  `listOrganizerConfigVersions({ operator_id, organizer_id })`, **première page seulement** ; la plus récente
  (la liste est de la plus récente à la plus ancienne) fournit `settings`, `version`, `valid_from`, `config_version_id`.
  Aucune version : table vide (premier réglage) ; `version` de base = 0.
- **Niveau organisateur** : choisir l'organisateur par `listOrganizers({ operator_id })` (liste déroulante ; un
  `ORGANIZER_ADMIN` n'en voit qu'un) ; sélection reflétée dans l'URL (UUID seulement).
- **Niveaux proposés** : chacun conditionné par la lecture ET l'écriture (`listPlatformConfigVersions` +
  `createPlatformConfigVersion`, etc.) ; lecture seule si l'écriture est refusée par `canCall` (table non
  modifiable, pas de bouton Publier).
- **Validation** : l'écran affiche version et date de la version lue ; `operatorId` vide (plateforme) : pas de niveau
  prestataire.

## Subtask T035 — Table modifiable et aperçu des différences

- **But** (R-08) : table à colonnes clé, type, valeur ; le contrat n'expose **pas** le catalogue des réglages.
- **Fichiers** : `settings-table.tsx`, `levels.ts` (association niveau → opérations de lecture et d'écriture),
  `diff.ts` (pure), `diff-preview.tsx`.
- **Édition** : valeur JSON typée : nombre, texte, booléen, objet/tableau (champ JSON validé à la saisie). Ajouter
  une ligne (clé non vide, unique), modifier, retirer (ligne barrée, annulable avant publication). Pas de liste
  de clés connues en dur : ne jamais deviner un catalogue.
- **Aperçu** (`diff.ts`, fonction pure testée) : compare le contenu **complet** d'origine et le contenu édité :
  `{ added: [{key,value}], changed: [{key,from,to}], removed: [{key,value}] }`, égalité profonde (ordre des clés
  indifférent). Aucun changement : bouton « Publier » désactivé (« rien à publier »). L'aperçu est affiché dans le
  `WriteDialog` de confirmation avant l'envoi.
- **Validation** : clé dupliquée, valeur JSON invalide, clé vide bloquées avant envoi ; contenu publié = table
  complète.

## Subtask T036 — Publication, refus par clé, conflit

- **Envoi** : `createPlatformConfigVersion` / `createOperatorConfigVersion` / `createOrganizerConfigVersion`, corps
  `{ settings }` = **contenu complet du niveau** (jamais un différentiel ; aucun autre champ, `additionalProperties:
  false`). La version et la date d'effet sont posées par le serveur ; réponse `201` `ConfigVersion` : afficher la
  nouvelle version et recharger la table depuis la réponse.
- **`422 VALIDATION_FAILED` avec `violations`** : afficher chaque violation **en face de la clé concernée** dans la
  table (message sous la ligne, ligne en erreur, focus sur la première). Lire la forme exacte de `violations` dans le
  schéma `Problem` du contrat avant de coder ; une violation qui ne désigne aucune clé s'affiche en bandeau du
  dialogue. Contrôles côté serveur (ordre) : type, bornes du catalogue, maximum du niveau supérieur ; ne rien
  recalculer côté client.
- **`409 CONFLICT_STATE`** (écriture concurrente, FR-008) : message « une autre version a été publiée depuis
  l'ouverture », **recharger** la dernière version et la montrer, en gardant les modifications de la personne dans
  l'aperçu si possible (sinon les perdre explicitement, avec avertissement) ; la clé d'idempotence est renouvelée
  pour la nouvelle tentative (nouvelle ouverture du dialogue).
- **`403 FORBIDDEN`** (niveau organisateur : clé réglée par un autre rôle) : « un réglage que votre rôle ne peut pas
  modifier » ; rien n'a été écrit ; `404 NOT_FOUND` ; `400` ; `401 REAUTH_REQUIRED` par `useWrite` (reprise, mêmes
  données, même clé).
- **Validation** : après `201`, la table n'est plus « modifiée » ; la version affichée est celle rendue par l'API.

## Subtask T037 — Messages et tests

- **Messages** : niveaux, colonnes, types, ajout/retrait, aperçu (trois groupes), codes d'erreur, conflit ; FR et EN.
- **Tests** (`config.test.tsx`, `diff.test.ts`) : cas minimum :
  - `diff` : ajouté, modifié, retiré, inchangé, objets imbriqués, ordre des clés ;
  - préremplissage depuis la dernière version (première de la page) ; publication envoie le contenu **complet** ;
  - `422` avec `violations` sur deux clés : chaque message sous sa clé ; `409` : rechargement et message ;
  - niveau organisateur : `listOrganizers` appelé, sélection de l'organisateur, un `ORGANIZER_ADMIN` voit le sien ;
  - rôle lecture seule : pas de Publier ; `REAUTH_REQUIRED` : reprise avec la même clé et le même contenu.

## Points de sécurité

- Aucun droit accordé côté client : un réglage « non modifiable » par rôle n'est pas masqué par le client (il ne le
  connaît pas) ; c'est le `403` de l'API qui juge (NFR-002).
- Publier un contenu complet depuis une lecture périmée peut écraser une version récente : le `409` de l'API est la
  protection ; ne jamais la contourner (pas de renvoi automatique).
- Valeurs de réglage : jamais journalisées côté client (peuvent contenir des seuils sensibles).

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/config` (série ; ne lance pas la batterie complète, elle l'est une fois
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

- Publier un différentiel au lieu du contenu complet ; un champ en plus de `settings` ; un réglage retiré qui
  réapparaît ; un réglage inchangé envoyé modifié (nombre transformé en texte).
- `violations` sur plusieurs clés : toutes visibles ? Une clé retirée de la table mais encore en violation.
- `409` : la personne croit-elle avoir publié ? Rechargement qui écrase la saisie sans le dire.
- Niveau organisateur choisi puis changé : le contenu de l'ancien organisateur est-il publié chez le nouveau ?
- Valeur JSON invalide, clé en double, très gros objet ; page `config/inconnu`.
- Bouton Publier visible en lecture seule ; double clic ; clé réutilisée après un `409`.

---
work_package_id: WP11
title: Relevé bancaire, import CSV, lignes et rattachement (US5)
dependencies: [WP04]
requirement_refs:
- FR-010
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: 674d37937bed4a196b22a314daf062199ad69666
created_at: '2026-12-04T16:14:12.818284+00:00'
subtasks: [T041, T042, T043]
phase: Phase 2 - Familles d'écritures
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/finance/
create_intent:
- apps/back-office/src/features/finance/statement-import.tsx
- apps/back-office/src/features/finance/statement-lines.tsx
- apps/back-office/src/features/finance/match-dialog.tsx
- apps/back-office/src/features/finance/csv-check.ts
- apps/back-office/test/ui/finance/statement-writes.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/finance/**
- apps/back-office/src/app/[locale]/(staff)/finance/**
- apps/back-office/test/ui/finance/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP11 — Relevé et rapprochement

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 (en particulier `bffPost` avec `opts.csv` et le corps `text/csv`) et §5 ;
- `<M>/contracts/bff-operations.md` : lignes « Relevé (US5) » ; `<M>/data-model.md` : « Ligne de relevé » ;
- `<M>/spec.md` : US5, FR-010, FR-016 à FR-018 ; `<M>/research.md` R-07 (CSV transmis tel quel, 1 Mio) ;
- `packages/contracts/openapi.yaml` : `importAccountStatement`, `listStatementLines`, `matchStatementLine`,
  `getLedgerReconciliation` ; schémas `StatementImportResult`, `StatementLine`, `StatementLineMatch`,
  `AccountReconciliation` ;
- code à étendre : `<A>/src/features/finance/{reconciliation-tab,tabs,finance-page,use-finance-event,messages}`.

## Objective

Dans l'onglet « rapprochement » de la finance d'un événement (existant, lecture seule), le prestataire ou
l'organisateur importe un relevé bancaire CSV, voit les lignes non rattachées, et rattache chaque ligne à une
transaction **ou** à une anomalie ouverte (exactement l'une des deux). Un rapprochement posé ne se défait pas.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP04 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission back-office-ecritures-01M90MS5`.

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

## Subtask T041 — Import d'un relevé CSV

- **But** : formulaire « Importer un relevé » dans l'onglet, dans un `WriteDialog`.
- **Fichiers** : `statement-import.tsx`, `csv-check.ts` (contrôles purs), `reconciliation-tab.tsx` (monte le
  formulaire et la liste), messages.
- **Paramètres de requête** (tous obligatoires) : `source` (texte ≤ 64), `statement_date` (`AAAA-MM-JJ`),
  `closing_balance` (entier en **unités mineures**, signé : refuser décimales et texte). **Chemin** : `ledger_id` de
  l'événement (`use-finance-event`) et `account_id` : compte d'argent choisi parmi ceux que rend
  `getLedgerReconciliation` (`AccountReconciliation.account_id`), liste déroulante (devise affichée).
- **Fichier** : `<input type="file" accept=".csv,text/csv">` lu côté navigateur en texte ; envoyé par
  `bffPost('importAccountStatement', params, { csv })` (WP04), `content-type: text/csv`. Contrôles avant envoi
  (`csv-check.ts`) : taille ≤ **1 Mio** (au-delà : message, aucun appel) ; première ligne = en-tête exact
  `external_ref;value_date;amount;currency` (séparateur point-virgule) ; au moins une ligne de données. Le contenu n'est
  pas réécrit : transmis tel quel. Le CSV n'est pas gardé en état après l'envoi.
- **Réponse `201`** (`StatementImportResult`) : afficher lignes créées, rapprochées automatiquement, déjà présentes
  (« un réimport ne crée aucune ligne en double » : expliquer `lines_existing`) ; invalider la liste et le rapprochement.
- **Codes** : `422 VALIDATION_FAILED` (devise ou compte étrangers au grand livre, ligne mal formée : afficher le
  `detail` traduit via le code, et la ligne fautive si l'API la désigne) ; `409 CONFLICT_STATE` ; `403` ; `404` ;
  `400 VALIDATION_FAILED` (paramètre, CSV > 1 Mio, mauvais type de contenu) ; `401 REAUTH_REQUIRED` par `useWrite`
  (le CSV choisi est conservé pour la reprise, même clé).
- **Validation** : bouton visible si `canCall(roles,'importAccountStatement')` (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`).

## Subtask T042 — Lignes du relevé et rattachement

- **Liste** : `useCursorList('listStatementLines', { ledger_id, account_id, matched })` ; par défaut `matched=false`
  (non rattachées), filtre « toutes / rapprochées / non rapprochées » et par compte ; colonnes : `external_ref`,
  `value_date`, montant (`Money`, signé), devise, `source`, état (`matched`), cible (transaction ou anomalie),
  rattachée par (`matched_by`, vide pour l'automatique) et le `matched_at`. Pagination par `load-more`.
- **Rattacher** (`matchStatementLine`, `statement_line_id` entier en chemin) : `WriteDialog` ; corps
  `StatementLineMatch` : **exactement l'un** de `transaction_id` ou `anomaly_id` (UUID) ; l'interface impose le choix
  par un sélecteur « transaction / anomalie » et n'envoie **jamais les deux ni aucun** ; UUID mal formé : message
  avant tout appel. Avertissement visible : « un rapprochement posé ne se défait pas ». Anomalies ouvertes
  proposables : lire `listAnomalies` (premier lot) filtré sur les types `PSP_TOPUP_OVER_LIMIT`,
  `PSP_TOPUP_NOT_CREDITED`, `PSP_MISMATCH` seulement **si** le filtre existe dans le contrat ; sinon saisie d'UUID.
- **Codes** : `409 CONFLICT_STATE` (ligne déjà rapprochée : recharger la ligne, montrer la cible) ; `422
  VALIDATION_FAILED` (transaction d'un autre grand livre ou ne mouvementant pas le compte de la ligne ; ni l'un ni
  l'autre, ou les deux) ; `404` ; `403` ; `400` ; `401 REAUTH_REQUIRED` par `useWrite`.
- **Validation** : après `200`, la ligne passe « rapprochée » avec sa cible, rendue par l'API ; l'état de
  rapprochement du compte (`lines_unmatched`) est rechargé.

## Subtask T043 — Messages et tests du rapprochement

- **Messages** : formulaire, aides (format CSV, unités mineures, 1 Mio), résultat d'import, filtres, rattachement,
  avertissement d'irréversibilité, codes d'erreur ; FR et EN, mêmes clés.
- **Tests** (`statement-writes.test.tsx`, `csv-check` inclus) : cas minimum :
  - import : paramètres `source`, `statement_date`, `closing_balance`, compte ; corps CSV transmis tel quel avec
    `opts.csv` ; CSV de 1 Mio + 1 octet : aucun appel ; en-tête incorrect : aucun appel ; `closing_balance` décimal
    refusé ;
  - résultat : trois compteurs affichés ; `422` : message lisible ;
  - rattachement : seulement `transaction_id` OU seulement `anomaly_id` envoyé ; les deux ou aucun : bloqué ;
  - `409` : ligne rechargée ; rôle sans droit (`SUPERVISOR`) : aucune action d'écriture ;
  - `REAUTH_REQUIRED` : reprise avec le même CSV et la même clé.

## Points de sécurité

- Le CSV peut contenir des références bancaires : jamais dans la console, un stockage, l'URL ni une clé de requête ;
  non conservé après l'envoi (état vidé). Aucune réécriture du contenu (pas de « nettoyage » silencieux).
- Aucun droit accordé côté client ; le contrôle de taille côté client est un confort, le relais et l'API refusent aussi.
- Le rapprochement est irréversible : confirmation explicite, pas d'envoi à l'appui d'une touche seule.
- Aucune opération ajoutée au relais ; aucune lecture hors de la liste fermée.

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/finance` (série ; ne lance pas la batterie complète, elle l'est une fois
avant la PR). `renderWithShell` (`test/ui/support`) avec `jest.mock('@/lib/api/bff-client')` ; `useWrite` reste réel.
Chaque test d'écriture vérifie : le corps envoyé, la **même** clé d'idempotence sur un second envoi, le message du
code d'erreur en FR puis en EN, l'action absente pour un rôle sans droit.
Lancer aussi les tests finance existants (`npx jest test/ui/finance`) : l'onglet reste lisible sans droit d'écriture.

## Definition of Done

- Tests du lot verts ; `i18n-keys` vert ; `npx tsc --noEmit`, eslint et prettier (100 colonnes) propres sur les
  fichiers du lot.
- Aucun fichier hors `owned_files` modifié (sinon, le dire dans la note du lot) ; aucune opération ajoutée au relais.
- Compte rendu du lot : champs du contrat incertains, écarts constatés, tout écart de sécurité (règle 1 du projet :
  décrit au porteur avant d'être codé, jamais en silence).

## Ce que le relecteur doit casser

- Un CSV de 1 Mio + 1 octet, vide, sans en-tête, avec séparateur virgule, avec BOM ; un réimport du même fichier.
- `closing_balance` « 12,5 » ou « abc » ; `statement_date` future ou mal formée ; `source` de 65 caractères.
- Rattachement avec deux cibles, aucune, ou un UUID mal formé ; ligne déjà rapprochée.
- Double clic sur « Importer » : un seul import (même clé) ? Rejeu après `REAUTH_REQUIRED` : même fichier ?
- Contenu du CSV retrouvé dans la console, le stockage ou le cache ; onglet affiché sans `listStatementLines` droit.
- Un rôle `SUPERVISOR` voit-il un bouton d'écriture ? Textes EN manquants.

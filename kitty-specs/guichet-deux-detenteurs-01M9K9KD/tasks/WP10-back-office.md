---
work_package_id: WP10
title: "Back-office"
dependencies:
- WP04
- WP06
requirement_refs:
- FR-009
- FR-013
- FR-014
- FR-015
- NFR-005
planning_base_branch: feat/guichet-deux-detenteurs
merge_target_branch: feat/guichet-deux-detenteurs
branch_strategy: Planning artifacts for this mission were generated on feat/guichet-deux-detenteurs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/guichet-deux-detenteurs unless the human explicitly redirects the landing branch.
subtasks:
- T044
- T045
- T046
- T047
phase: Phase 4 - Back-office et documents
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
owned_files:
- apps/back-office/src/features/finance/**
- apps/back-office/src/features/event-settings/diff.ts
- apps/back-office/src/features/event-settings/fields.ts
- apps/back-office/src/features/event-settings/event-settings.tsx
- apps/back-office/src/features/event-settings/messages.fr.json
- apps/back-office/src/features/event-settings/messages.en.json
- apps/back-office/src/features/event-settings/messages.es.json
- apps/back-office/src/features/event-settings/messages.it.json
- apps/back-office/src/features/event-settings/messages.pt.json
- apps/back-office/src/features/config/settings-catalog.ts
- apps/back-office/src/features/config/messages.fr.json
- apps/back-office/src/features/config/messages.en.json
- apps/back-office/src/features/config/messages.es.json
- apps/back-office/src/features/config/messages.it.json
- apps/back-office/src/features/config/messages.pt.json
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/test/ui/finance/**
- apps/back-office/test/ui/field-inventory/mission-c.json
- apps/back-office/src/generated/audit-codes.ts
authoritative_surface: apps/back-office/src/features/finance/
create_intent:
- apps/back-office/src/features/finance/other-payment-gaps.tsx
- apps/back-office/src/features/finance/receipt-viewer.tsx
- apps/back-office/src/features/finance/loss-request-panel.tsx
- apps/back-office/src/features/finance/other-lines.tsx
- apps/back-office/test/ui/finance/other-payments.test.tsx
- apps/back-office/test/ui/finance/cash-session-other-lines.test.tsx
- apps/back-office/test/ui/field-inventory/mission-c.json
history:
- timestamp: '2026-12-11T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---
# Work Package Prompt: WP10 : Back-office

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-C/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §2, §1.5 ; `<M>/contracts/contract-delta.md` (tout) ; dans la lane, `packages/contracts/openapi.yaml`
  régénéré par WP04 : `CashSession.other_lines`, `OtherCountLine`, `OtherPaymentGap`, `OtherPaymentLossRequest`,
  `listOtherPaymentGaps`, `getOtherPaymentReceipt`, `requestOtherPaymentLoss`, `EventUpdate` (deux seuils), `ApprovalAction` ;
- page de session : `apps/back-office/src/features/finance/cash-session-page.tsx` (l. 41-80 requête et lecture, l. 88-149 carte
  du détail, l. 150-200 fermeture et refus 409/403) ; rapprochement : `reconciliation-tab.tsx` (90 lignes, entier), `statement-lines.tsx`,
  `match-dialog.tsx` ; `finance/messages.ts` et `messages.fr.json` (clés `cash.*`, `reconciliation.*`) ;
- écriture à deux personnes depuis un panneau : `apps/back-office/src/features/cash-deposits/deposit-panel.tsx` (entier :
  `useWrite`, `ReauthPrompt`, `SidePanel`, messages d'erreur) et `cash-deposits-screen.tsx` ;
- configuration : `features/event-settings/diff.ts` l. 4-40 (`ORGANIZER_KEYS`), `fields.ts` l. 20-60 (onglet `money`),
  `event-settings.tsx` l. 220-240 (validation entière), `features/config/settings-catalog.ts` l. 22-100 (copie typée du catalogue
  de l'API, comparée par `test/server/config/settings-catalog.test.ts`) ; la note de lane de WP05 pour les **noms exacts** des
  quatre réglages ;
- relais : `src/server/bff/operations.ts` l. 40-75 (`get`, `post`) et l. 534-545 (modèles `listCashDeposits`,
  `requestDeskDebtWriteoff`) ; `src/app/api/bff/[operation]/route.ts` l. 175-181 (réponse relayée en flux, `cache-control:
  no-store` toujours posé) ; `src/lib/api/bff-client.ts` l. 132-164 (`bffGet`, `bffDownloadHref`) ;
- tests modèles : `test/ui/finance/{finance,cash-close-coherence,reconciliation-export}.test.tsx` et `support.tsx` ;
  `test/ui/field-inventory/{coverage,field-inventory}.test.ts` ; `test/ui/i18n-translations.test.ts`.

> **Les corrections E4 de `interfaces.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

## Objective

Un superviseur ou un organisateur voit, par moyen « Autre », ce qui était attendu, ce que le caissier a déclaré et l'écart ; une
personne qui rapproche voit les achats « Autre » sans ligne de relevé, ouvre la photo du reçu à la demande (lecture auditée,
jamais mise en cache) et demande une perte confirmée ; l'organisateur règle les deux seuils sous les plafonds du prestataire.
Tout nouveau texte existe en fr, en, es, it et pt.

## Branch Strategy

- Planification et fusion : `feat/guichet-deux-detenteurs`. Dépend de WP04 seul (contrat et code généré) : `merge-deps.sh <lettre>`
  d'abord. **Les routes du serveur (WP05 à WP08) n'existent pas dans ta lane** : tout se teste contre des réponses simulées.
- Travaille dans le worktree de la lane qui porte WP10 (`lanes.json`). `LC_ALL=C LANG=C spec-kitty agent action implement WP10
  --agent claude --mission guichet-deux-detenteurs-01M9K9KD`.

## Périmètre et arbitrages

- `owned_files` seulement, plus ces **retouches hors carte, une ligne chacune, listées dans la note** (sans elles, `tsc` ou un
  test existant rougit) : `src/lib/api/types.ts` (liste des opérations relayées : +3), `src/lib/nav/screen-map.json` (opérations de
  l'écran des caisses et du rapprochement), `test/server/bff/operations-contract.test.ts` (177 → 180) et `operations-list.test.ts`
  (liste attendue), `src/features/approvals/{action-roles.ts,approvals-screen.tsx,effects.ts,messages.*.json}` (action
  `OTHER_PAYMENT_LOSS`, modèle `CASH_DEPOSIT` : rôles `ORGANIZER_ADMIN`, `OPERATOR_ADMIN`), `src/features/audit/messages.*.json` (action
  `RECEIPT_VIEWED`), `test/ui/event-settings/*` et `test/ui/config/*` si leurs jeux d'essai figent la liste des clés.
- **`src/generated/**` est à WP04** : ne modifie rien. `generated/audit-codes.ts` dépend de l'API de WP06 (`RECEIPT_VIEWED`) : absent
  de ta lane, il est régénéré (`node apps/back-office/scripts/gen-audit-codes.mjs`) après la fusion de WP06 ; signale-le dans la
  note, n'ajoute pas le code à la main. Les messages `action.RECEIPT_VIEWED` sont à toi (cinq langues).
- Mêmes règles de sécurité qu'au reste du back-office : aucun droit jugé côté navigateur (`RequireOperation`, `can(op)` ne servent
  qu'à masquer) ; l'API juge. Aucune dépendance nouvelle.
- Photo : **jamais** dans `localStorage`, `sessionStorage`, l'URL, le DOM tant que personne n'a cliqué, ni une clé de requête mise en
  cache (`useQuery`) : `fetch` explicite, `Blob` en mémoire, `URL.revokeObjectURL` à la fermeture.
- Si un nom du contrat diffère de ce prompt, **le contrat de ta lane fait foi** ; signale l'écart.

## Subtask T044 : page de session, lignes par moyen

- **But** : `cash-session-page.tsx` affiche `other_lines` de `getCashSession` (composant `other-lines.tsx`).
- Renvois : `cash-session-page.tsx:88-149` (liste `<dl>`) ; `Money` (`@/components/money`), `Badge`.
- Règle d'affichage (`AGENT` aveugle côté API, mais l'écran ne doit pas non plus inventer) : une ligne par moyen avec libellé du
  moyen (clés `otherMethod.WAVE`, `…ORANGE_MONEY`, `…CARD_TPE`, `…BANK_TRANSFER`, `…OTHER`), déclaré, attendu, écart ; une valeur
  `null` ou absente s'affiche « — » (`cash.none`), jamais 0 ; écart non nul : `Badge` danger ; aucune ligne si `other_lines` est
  vide ou absent. Le texte de refus de fermeture 409 gagne un cas : `OTHER_COUNT_MISSING` (« total déclaré manquant »), distinct du 409 existant.
- Cas à tester (`cash-session-other-lines.test.tsx`, modèle `cash-close-coherence.test.tsx`) : session fermée avec deux moyens
  (écart sur un) ; session ouverte `AGENT` : lignes sans attendu ni écart, aucun « 0 » inventé ; `other_lines` absent : page
  d'aujourd'hui inchangée (tests existants verts) ; fermeture refusée 409 `OTHER_COUNT_MISSING` : message dédié et session
  toujours ouverte.
- Piège : `Money` prend des unités mineures et la devise de l'événement (`ev.currency`) : ne reformate pas à la main.

## Subtask T045 : rapprochement, achats sans ligne, photo, demande de perte

- **But** : sous le rapprochement, un bloc « Achats « Autre » sans ligne de relevé » (`other-payment-gaps.tsx`).
- Renvois : `reconciliation-tab.tsx:34-90` (où insérer, après `StatementLines`) ; `deposit-panel.tsx` pour le panneau de
  demande ; `tabs.ts` (l'onglet `reconciliation` liste ses opérations : ajoute `listOtherPaymentGaps` à `ops` ; `satisfies` contre
  `OperationId` du code généré).
- Liste : `bffGet('listOtherPaymentGaps', { ledger_id, cursor, limit })`, page par curseur (« voir plus »), colonnes moyen,
  montant, date, session (`ObjectLabel`) ; état vide ; erreur avec `ErrorBanner` ; la liste ne s'affiche que si
  `can('listOtherPaymentGaps')`.
- Photo (`receipt-viewer.tsx`) : bouton « Voir la photo du reçu » visible si `can('getOtherPaymentReceipt')` ; au clic seulement,
  `fetch(bffDownloadHref('getOtherPaymentReceipt', { other_payment_id }), { credentials: 'same-origin', cache: 'no-store' })`,
  `res.blob()`, `URL.createObjectURL`, rendu dans un panneau avec `alt` traduit ; fermeture : `revokeObjectURL`. **410** : message
  « photo effacée » ; 404 : « aucune photo » ; 403 : message d'accès refusé. Le bouton n'a aucun effet tant qu'un chargement est en cours.
- Perte (`loss-request-panel.tsx`) : panneau modèle `deposit-panel.tsx` : montant (≤ achat, prérempli au montant, borne côté
  client indicative) et motif (une ligne, 1 à 500 caractères, compteur) ; `bffPost('requestOtherPaymentLoss', { ledger_id,
  other_payment_id }, { amount, reason }, { idempotencyKey })` ; succès **202** : bandeau « demande envoyée, une autre personne doit
  l'approuver » (rien n'est écrit) avec lien vers `/approvals` ; échecs 403/404/409/422 : messages traduits par code.
- Cas à tester (`other-payments.test.tsx`) : liste de deux pages (suite par curseur) ; vide ; erreur ; sans droit `can`, ni liste ni
  bouton ; **clic photo** : aucun `fetch` avant le clic, un seul après, `Cache-Control` demandé `no-store`, `revokeObjectURL` appelé
  à la fermeture, aucune photo dans `localStorage`/`sessionStorage`, 410 et 404 affichés ; demande de perte : validation du montant
  (0, négatif, au-dessus de l'achat) et du motif (vide, 501 caractères, retour à la ligne) sans appel ; 202 sans écriture
  simulée ; réauthentification demandée (`needsReauth`) ; une clé d'idempotence par envoi.
- Piège : le corps de la requête de perte ne contient ni l'événement, ni le prestataire, ni l'acteur : l'API les lit en base.

## Subtask T046 : configuration, deux seuils et leurs plafonds

- **But** : l'organisateur règle `other_payment_proof_threshold` et `other_payment_supervisor_threshold` (onglet « argent » des
  réglages de l'événement) ; le prestataire règle leurs deux plafonds (écran de configuration du prestataire).
- Renvois : `diff.ts:4-20` (`ORGANIZER_KEYS`) ; `fields.ts` onglet `money` (modèle `cash_refund_single_max`, `kind: 'int'`) ;
  `event-settings.tsx:231` (la validation entière doit couvrir les deux clés) ; `config/settings-catalog.ts:55-58` et `:90`
  (entrées `cash_refund_single_max` avec `cappedBy` et `cash_refund_single_max_cap`) ; messages `field.<clé>` (event-settings) et
  `setting.<clé>.label` / `.help` (config).
- Règles : les quatre entrées du catalogue du back-office reprennent **champ par champ** celles que WP05 a posées dans
  `apps/api/src/configuration/settings-catalog.ts` (clés, niveau, type `amount`, défauts 10 000 et 50 000, `cappedBy`) : le test
  `test/server/config/settings-catalog.test.ts` les compare à la source ; lance-le, il doit passer sans toucher à l'API. Clés de
  l'organisateur uniquement dans l'envoi de l'organisateur, jamais celles du prestataire (règle de `diff.ts`).
- Cas à tester : saisie valide, non entière, négative ; seuil au-dessus du plafond du prestataire affiché comme refusé (message de
  l'API relayé par `messageForFailure`, jamais deviné côté client) ; le test de `settings-catalog` ; l'envoi ne contient que les
  clés modifiées.

## Subtask T047 : cinq langues, inventaire des champs, tests

- **But** : aucun texte absent d'une langue ; chaque champ de saisie nouveau dans l'inventaire.
- Langues : `finance/messages.{fr,en,es,it,pt}.json` (toutes les clés nouvelles : moyens, colonnes, bouton et panneau de la photo,
  panneau de perte, messages 410/404/403/409), `event-settings`, `config`, `approvals`, `audit` (voir périmètre). `finance/messages.ts`
  suit la forme actuelle. `npm run i18n:status -w @cashless/back-office` : **aucune clé manquante, aucune dette** (le cliquet est
  supprimé : un manque échoue), puis `test/ui/i18n-translations.test.ts`, `i18n-complete.test.ts`, `i18n-keys.test.ts`.
- Inventaire : `test/ui/field-inventory/mission-c.json`, une entrée par champ de saisie ajouté (montant et motif de la perte, les
  deux seuils, les deux plafonds) au format de `wp20.json` : `screen`, `file`, `field`, `nature` (`montant` ou `texte-libre`),
  `control` (`nombre` ou `libre`), `source` (opération du contrat), `justification` obligatoire pour un champ `libre`. `coverage.test.ts`
  et `field-inventory.test.ts` verts : le second **refuse `libre` pour un champ qui est un paramètre ou une énumération du contrat**.
- Relais : `operations.ts` : `listOtherPaymentGaps: get('/ledgers/{ledger_id}/other-payments/gaps', ['ledger_id'], PAGE)`,
  `getOtherPaymentReceipt: get('/other-payments/{other_payment_id}/receipt', ['other_payment_id'])`, `requestOtherPaymentLoss:
  post('/ledgers/{ledger_id}/other-payments/{other_payment_id}/loss/approval-requests', ['ledger_id','other_payment_id'])` ;
  l'en-tête du fichier et `src/lib/api/types.ts` : « 180 opérations ». `createDeskTopup` n'est **pas** relayé (terminal seul).
  Le relais ne juge d'aucun droit.
- Rôles : `src/generated/operation-roles.ts` (WP04) donne les rôles ; `test/server/socle/operation-roles.test.ts` doit rester vert.

## Validation

- Jest du back-office, depuis `apps/back-office` : `npx jest test/ui/finance test/ui/field-inventory test/ui/i18n-translations.test.ts
  test/ui/i18n-complete.test.ts test/ui/event-settings test/ui/config test/ui/approvals test/ui/audit test/ui/nav test/server/bff
  test/server/config test/server/socle` ; `npx tsc --noEmit` ; `npx eslint` et `npx prettier --check` sur tes fichiers.
  **Après tout ajout au contrat, relance le Jest complet des dossiers listés** (leçon des missions 14).
- **Mutations**, une par contrôle : `fetch` de la photo lancé au rendu ; `revokeObjectURL` retiré ; photo mise en cache par
  `useQuery` ; borne du montant de perte retirée ; motif multi-ligne accepté ; clé italienne retirée d'un fichier de messages ;
  seuil `ORGANIZER` envoyé avec une clé du prestataire ; écart `null` affiché comme 0.

## Definition of Done

- Code et tests commités ; `tsc`, `eslint`, `prettier --check`, `i18n:status` verts ; retouches hors carte listées ; note : la
  régénération de `audit-codes.ts` reste à faire après WP06.
- Compte rendu : fichiers à faire relire par une personne : `receipt-viewer.tsx` (affichage d'une donnée personnelle) et
  `src/server/bff/operations.ts` (liste fermée du relais).

## Risques et points de sécurité

- La photo d'un reçu est une donnée personnelle : lecture auditée côté API, donc **un chargement = une ligne d'audit** ; pas de
  préchargement, pas de rechargement automatique, pas d'`<img>` avec l'URL du relais dans le HTML initial.
- La liste fermée du relais est une barrière de sécurité : seules trois opérations s'ajoutent, aucune écriture sans garde.
- Un écran qui laisse croire à une perte déjà écrite avant la seconde approbation : le texte du succès dit « demande », jamais « perte enregistrée ».

## Ce que le relecteur doit tenter de casser

Une photo qui se charge sans clic, se met en cache (navigateur, `useQuery`, stockage) ou reste affichée après fermeture ; deux
chargements pour un clic ; un 410 affiché comme une image vide ; une demande de perte avec un montant supérieur à l'achat, un motif
d'une autre ligne ou un identifiant d'acteur dans le corps ; l'écran du caissier (`AGENT`) qui affiche un attendu ou un écart ; une
clé absente de l'une des cinq langues ; un champ de saisie hors inventaire ; un écart `null` rendu comme « 0 » ; une opération
relayée non listée (`createDeskTopup`) ou une opération listée sans route de contrat ; les seuils envoyés avec des clés du prestataire.

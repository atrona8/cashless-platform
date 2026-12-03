---
work_package_id: WP08
title: Comptabilité et finances de l'événement, en lecture (US8)
dependencies: [WP05]
requirement_refs:
- FR-014
- FR-013
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: 10f4fb848e7f4581c371b4545c489031d09ca8f8
created_at: '2026-12-03T00:09:44.039228+00:00'
subtasks: [T040, T041, T042, T043, T044, T045]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/finance/
create_intent:
- apps/back-office/src/features/finance/messages.fr.json
- apps/back-office/src/features/finance/messages.en.json
- apps/back-office/src/app/[locale]/(staff)/finance/[eventId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/finance/[eventId]/cash/[cashSessionId]/page.tsx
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

# Work Package Prompt: WP08 — Comptabilité et finances de l'événement

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 (briques de la coquille, **à utiliser telles quelles**) et §5 ;
- `<M>/contracts/bff-operations.md` : lignes « Finances (US8) » ; `<M>/data-model.md` « Règles d'affichage » ;
- `<M>/spec.md` : US8, FR-014, FR-013, C-005 ; décision `01M8W8VJHBDM710GEQCHR6H8DS` ;
- contrat, opérations `getPartyStatement`, `getEventRemainingBalances`, `listCashSessions`, `getCashSession`,
  `listPayoutEntitlements`, `listPayouts`, `getLedgerReconciliation`, `exportAccounting` : description et paramètres
  (`grep -n "operationId: <nom>" packages/contracts/openapi.yaml`) ; schémas `PartyStatement` (et ses lignes),
  `RemainingBalances`, `CashSession`, `PayoutEntitlement`, `Payout`, `AccountReconciliation`, `Event` ;
- `kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/use-case.md` : vocabulaire des relevés et versements
  (lecture rapide).

## Objective

Le besoin du directeur, transmis le 02/12/2026 : pour un événement, l'organisateur ou le prestataire consulte son
relevé (ce qui lui revient, ce qui a été versé), les soldes restants des bracelets, les sessions de caisse, les droits
à versement et les versements, le rapprochement, et télécharge l'export comptable. **Aucune écriture** depuis ces
écrans (C-005 : versements, clôture, rapprochement manuel au second lot ou aux missions F et G).

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`). Dépend de WP05 :
  `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline` dans la lane.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- **Argent réel en FCFA** (relevés, versements, caisses, rapprochement) via `Money` ; **soldes des bracelets en UV**
  (`Uv`) pour les soldes restants (paid et promo) — ADR-275, data-model.
- Onglets visibles selon `can(op)` ; un onglet sans droit n'apparaît pas ; une adresse directe vers un onglet sans
  droit affiche `AccessDenied` (US8 scénario 4). Le serveur filtre le reste (US8 scénario 2 : ne pas filtrer côté
  écran).
- `ledger_id` = `Event.ledger_id` (charger `getEvent`) ; `operator_id` = `useStaff().operatorId`.
- Choix de la partie du relevé (contrat : `party_id` désigne le commerçant ou l'organisateur, omis pour `OPERATOR` et
  `PLATFORM`) :
  - `ORGANIZER` → `party_id = Event.organizer_id` ;
  - `OPERATOR`, `PLATFORM` → sans `party_id` ;
  - `MERCHANT` → proposé seulement à une personne qui a une affectation `MERCHANT_ADMIN` (`scope_type` commerçant) :
    `party_id = scope_id` (une liste si plusieurs). Aucune autre source de commerçants (pas d'opération pour les
    lister dans la liste fermée).
  - Proposer par défaut la partie qui correspond au rôle : `ORGANIZER_ADMIN` → organisateur, `OPERATOR_ADMIN` →
    prestataire. Toutes les parties restent sélectionnables ; un `403` de l'API → `AccessDenied` sur l'onglet.
- Téléchargements : `DownloadLink` vers `bffDownloadHref` (`format=csv`) ; nom de fichier fourni par
  `Content-Disposition` de l'API.

## Subtask T040 — Page et onglets

- Route `/{l}/finance/[eventId]` (`?tab=statement|balances|cash|payouts|reconciliation|export`), en-tête de
  l'événement (nom, statut, devise, fuseau), onglets filtrés par `can`. Onglet par défaut : le premier permis.
  Personne sans aucun des huit droits → `AccessDenied`.

## Subtask T041 — Relevé par partie

- Onglet `statement` : sélecteur de partie (arbitrages), `useCursorList('getPartyStatement', { operator_id,
  event_id, party_kind, party_id })` ; en-tête : `closing_balance` (« solde qui revient à la partie ») ; lignes :
  date, type d'écriture (libellé traduit pour les types connus, sinon clé brute), libellé ou référence si présent,
  montant (FCFA, signe visible) ; regroupement visuel par nature si le schéma de ligne porte une nature (ventes,
  frais, casse, versements : US8 scénario 1) — sinon, filtre par type. Bouton « Télécharger (CSV) ».

## Subtask T042 — Soldes restants et caisses

- Onglet `balances` : `getEventRemainingBalances` : date (`as_of`), nombre de portefeuilles, total payé, total
  offert (UV) ; « Télécharger (CSV) ».
- Onglet `cash` : `useCursorList('listCashSessions', { event_id, status })` ; colonnes : ouverture, statut, terminal,
  compté, attendu, écart (badge si non nul), anomalie d'écart (lien `/{l}/anomalies?eventId=…`). Ligne →
  `/{l}/finance/{eventId}/cash/{cash_session_id}` : `getCashSession`, tous les champs utiles, dernier comptage.

## Subtask T043 — Versements et rapprochement

- Onglet `payouts` : deux blocs. « Droits à versement » (`useCursorList('listPayoutEntitlements', { ledger_id })`) :
  partie, nature, droit net, versements en cours, disponible. « Versements » (`useCursorList('listPayouts', {
  ledger_id, status })`) : date, bénéficiaire, montant, moyen, statut, référence externe, motif d'échec. Lecture
  seule : aucun bouton de lot, de confirmation ni d'échec.
- Onglet `reconciliation` (gardé en lecture, analyse F3 : au-delà de la décision DM, signalé au porteur ; aucune
  action de rapprochement, C-005) : `getLedgerReconciliation` : un bloc par compte (`AccountReconciliation`) avec les
  montants et écarts rendus par l'API, sans recalcul.

## Subtask T044 — Export comptable

- Onglet `export` : entité (organisateur `Event.organizer_id` ou prestataire `operator_id`, selon les rôles ; les
  deux pour un `OPERATOR_ADMIN`), période (préremplie avec les dates de l'événement, dans son fuseau, convertie en
  `date` `AAAA-MM-JJ`), bouton « Télécharger l'export » (`DownloadLink` vers `exportAccounting`). Texte d'aide :
  les lignes non mappées sont listées en tête du fichier (en-tête `X-Unmapped-Count`). Si l'API rend une erreur, le
  navigateur affiche le `problem+json` : préférer un téléchargement par `fetch` + `Blob` qui lit le statut, affiche
  `ErrorBanner` en cas d'erreur et le nombre de lignes non mappées en cas de succès ; nom du fichier depuis
  `Content-Disposition`. Même mécanisme pour les autres CSV si simple (sinon lien direct).

## Subtask T045 — Tests

- `test/ui/finance/*.test.tsx` avec `renderWithShell` et `jest.mock('@/lib/api/bff-client')`. Cas minimum :
  - onglets : `ORGANIZER_ADMIN` voit relevé, soldes, caisses, versements, rapprochement, export ; `SUPERVISOR` voit
    caisses et rapprochement seulement ; personne sans droit → `AccessDenied` ; adresse directe d'un onglet interdit
    → `AccessDenied` ;
  - relevé : `ORGANIZER` envoie `party_id = organizer_id`, `OPERATOR` n'envoie pas `party_id` ; `closing_balance`
    en FCFA ; pagination ; 403 → `AccessDenied` ;
  - soldes restants en UV ; caisse avec écart → badge ; versements sans aucun bouton d'action ;
  - export : paramètres `entity`, `from`, `to` corrects ; succès → nombre de lignes non mappées affiché ; erreur →
    `ErrorBanner`.

## Definition of Done

- Tests du lot verts ; `i18n-keys` vert ; typecheck, eslint, prettier propres. Captures si l'environnement de démo
  est disponible (sinon, dis-le).
- La note du lot dit quelles données de démo manquent pour remplir chaque onglet (ex. aucun versement, aucune caisse
  close) : WP09 et l'orchestrateur décideront s'il faut en ajouter.

## Reviewer guidance

- Tente : une écriture possible depuis un onglet ; un montant d'argent réel en UV ou un solde de bracelet en FCFA ;
  un recalcul local d'un total rendu par l'API ; un `party_id` d'organisateur envoyé pour `OPERATOR` ; un onglet
  visible sans droit ; un filtrage de lignes côté écran ; un export qui affiche la page d'erreur brute.

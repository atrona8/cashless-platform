---
work_package_id: WP10
title: 'Argent : anomalie, versements, relevés, caisse'
dependencies: [WP06]
requirement_refs:
- FR-006
- FR-007
- FR-008
- FR-009
- FR-018
- NFR-004
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: bcba8b1abbdcd978d85657826c0c9d6c16cab2f8
created_at: '2026-12-07T13:29:37.064982+00:00'
subtasks: [T045, T046, T047, T048, T049, T050]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/finance/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/anomalies/[anomalyId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/payouts/page.tsx
- apps/back-office/src/features/anomalies/anomaly-detail.tsx
- apps/back-office/src/features/payouts/operator-payouts.tsx
- apps/back-office/test/ui/payouts/operator-payouts.test.tsx
- apps/back-office/test/ui/anomalies/anomaly-detail.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/finance/**
- apps/back-office/src/features/anomalies/**
- apps/back-office/src/features/payouts/**
- apps/back-office/src/app/[locale]/(staff)/finance/**
- apps/back-office/src/app/[locale]/(staff)/anomalies/[anomalyId]/**
- apps/back-office/src/app/[locale]/(staff)/payouts/**
- apps/back-office/test/ui/finance/**
- apps/back-office/test/ui/anomalies/**
- apps/back-office/test/ui/payouts/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP10 — Argent : anomalie, versements, relevés, caisse

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US2, FR-006 à FR-009, FR-018 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/plan.md` « Contradictions signalées » n° 1 (SUP-09) ;
- contrat : `listAnomalies`, `classifyAnomaly` (`202` éventuel), `listPayoutEntitlements`, `listPayouts`,
  `requestPayoutBatch` (`202`), `confirmPayout`, `exportPayoutBatch`, `getPartyStatement`, `exportAccounting`,
  `getCashSession`, `closeCashSession` (description : comptage préalable, superviseur sans comptage) ;
- code : `apps/back-office/src/features/finance/` (onglets existants `payouts-tab.tsx`, `statement-tab.tsx`, `export-tab.tsx`,
  `cash-session-page.tsx`, `csv-download.tsx`), `apps/back-office/src/features/anomalies/` (`classify-dialog.tsx`) ;
- PNG : `ORG-16.png`, `ORG-18.png`, `OPE-09.png`, `ORG-19.png`, `SUP-09.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Actions d'argent sur les écrans existants et nouveaux : détail d'une anomalie (ORG-16), versements de l'organisateur
(ORG-18) et du prestataire (OPE-09), relevés et export (ORG-19), fermeture d'une session de caisse (SUP-09). Montants
de l'API seulement, jamais recalculés.

## Subtask T045 — ORG-16 Détail d'une anomalie

- Route `anomalies/[anomalyId]` : données lues de `listAnomalies` (pas d'opération unitaire au contrat : filtre par
  identifiant si le contrat le permet, sinon recherche dans la page courante + message « introuvable » ; le noter) ;
  classement par le dialogue existant (`classify-dialog.tsx`) ; `202` → bandeau. Lien depuis la liste existante.

## Subtask T046 — ORG-18 Versements de l'organisateur

- Onglet Versements de `finance/[eventId]` : actions « Demander un lot » (`requestPayoutBatch`, réponse `202` →
  bandeau avec lien vers la demande, montant affiché = celui rendu), « Confirmer le virement » (`confirmPayout`,
  champs du contrat), « Exporter » (`exportPayoutBatch` via `csv-download.tsx`). Actions masquées sans `can`.

## Subtask T047 — OPE-09 Versements du prestataire

- Route `payouts` : pour le prestataire, liste de ses événements (`listEvents`) puis, par événement, les droits et
  versements (mêmes composants que T046, partagés dans `features/payouts/` ou réutilisés depuis `finance/`).

## Subtask T048 — ORG-19 Relevés et export

- Onglets Relevé et Export : sélection de la partie (`party_kind` du contrat), relevé (`getPartyStatement`), export
  comptable (`exportAccounting`, paramètres du contrat) ; reprendre l'existant, compléter ce qui manque d'après la
  carte (« pas de liste des relevés ») sans opération nouvelle.

## Subtask T049 — SUP-09 Fermeture de caisse

- `cash-session-page.tsx` : bouton « Fermer la session » (si `can('closeCashSession')` et session `OPEN` comptée),
  confirmation, **aucune saisie de montant** ; `200` → session rendue (théorique, compté, écart **lus**) ; `409` →
  « session non comptée ou déjà fermée » ; `403` → « le superviseur qui ferme ne doit pas avoir compté ».

## Subtask T050 — Textes et tests

- Messages complétés (`finance`, `anomalies`, `payouts`). Tests : `requestPayoutBatch` `202` → bandeau, aucun
  « succès » ; `confirmPayout` corps exact ; export lancé ; relevé rendu ; fermeture : corps vide, écart affiché
  depuis la réponse (pas de soustraction locale : valeur incohérente simulée affichée telle quelle), `409` et `403` ;
  anomalie : classement, `202` ; rôles sans droit → actions absentes ; aucun `style`.

## Definition of Done

- `npx jest test/ui/finance test/ui/anomalies test/ui/payouts --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier.

## Ce que le relecteur doit casser

- Un écart ou un total calculé dans le navigateur ; un `202` présenté comme fait.
- Une saisie de montant à la fermeture ; un bouton de fermeture pour un rôle sans droit.
- Un test existant de `finance` affaibli.

---
work_package_id: WP07
title: Serveur - versement unique au prestataire
dependencies: [WP03, WP05]
requirement_refs:
- FR-007
- SC-004
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
subtasks: [T029, T030, T031, T032, T033]
phase: Phase 3 - Serveur
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/payouts/
create_intent: [apps/api/test/integration/platform-conversion/operator-payout.spec.ts, apps/api/test/unit/builders/closing/payout-platform.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/payouts/**, apps/api/src/ledger/builders/closing/payout.ts, apps/api/test/integration/platform-conversion/operator-payout.spec.ts, apps/api/test/unit/builders/closing/payout-platform.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP07 : Serveur, versement unique au prestataire

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1.6 (`create_payout_batch` en `PLATFORM`, `operator_payout_justification`), §2.2
  (`getOperatorPayoutJustification`), §2.3 ;
- `<M>/plan.md` « Précisions du plan » points 3 et 4 ; la note de WP03 (forme des lignes de versement retenue) ;
- `API/payouts/entitlements.ts` (entier), `API/payouts/payout-action.ts` (`resolve` l. ~266, `precheck` l. ~345-363,
  `execute` l. ~385-449, `sqlLines` l. ~470, validation l. ~505-530), `API/payouts/payouts.module.ts`,
  `API/payouts/payout-batches.controller.ts`, `API/ledger/builders/closing/payout.ts` ;
- `M/0085_payouts.sql:123-299` (`create_payout_batch` construit lui-même les lignes `PAYOUT_INITIATED` à partir de
  `p_lines`) et sa version `0108` de WP03.

## Objective

Dans un grand livre `PLATFORM`, les droits des commerçants, de l'organisateur et du prestataire apparaissent comme un
seul droit du prestataire, détaillé par bénéficiaire ; un lot de versements ne paie que ce droit (ou celui de la
plateforme) ; le justificatif liste chaque droit soldé. En `LEGACY`, rien ne change.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP03 et WP05 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `owned_files` seulement. Calendrier, validation, blocage des versements : inchangés (mission F).
- La base (WP03) fait foi sur ce qui est accepté ; le serveur ne fait que présenter et demander. Un contrôle serveur
  plus strict que la base est admis ; plus large, jamais.
- `buildPayoutInitiated` (`closing/payout.ts`) : si aucun chemin de production ne l'appelle pour un versement (les
  lignes sont construites en SQL), ne le modifie pas ; sinon aligne-le sur les lignes de WP03. Écris dans la note ce
  que tu as constaté (`grep -rn buildPayoutInitiated apps/api/src`).

## Subtask T029 — Droit unique en `PLATFORM`

- `EntitlementService.forLedger` : pour un grand livre `PLATFORM`, renvoie un droit `OPERATOR` égal à la somme des
  `net_claim > 0` des commerçants, de l'organisateur et du prestataire (moins les versements en cours vers le
  prestataire), avec `details[]` par partie, et le droit `PLATFORM` à part ; aucun droit `MERCHANT` ni `ORGANIZER`
  payable. Si un `net_claim` est négatif (créance restante), le droit du prestataire en tient compte et vaut au plus 0.
- Le schéma de réponse vient du contrat (WP04) : si `details` n'y figure pas, n'ajoute pas de champ ; signale-le.

## Subtask T030 — Demande et exécution du versement

- `payout-action.ts` : en `PLATFORM`, `validate`/`precheck` refusent un bénéficiaire autre que le prestataire ou la
  plateforme (422 ou 409, selon la convention du fichier) ; pour le prestataire, montant = droit unique exact ;
  `sqlLines` envoie la forme attendue par la `create_payout_batch` de WP03.
- `resolve` : le bénéficiaire prestataire est l'`operator_id` du grand livre.

## Subtask T031 — Lignes du versement

- Selon la forme constatée (voir Périmètre) : alignement de `buildPayoutInitiated` ou aucun changement ; dans les deux
  cas, un test unitaire montre les lignes attendues d'un versement `PLATFORM` (une ligne par droit soldé, crédit
  total sur `L-VERS-ENCOURS`).

## Subtask T032 — Justificatif

- `GET /ledgers/{ledger_id}/operator-payout-justification` (rôles §2.2) : lit `operator_payout_justification` ;
  dernier versement du prestataire, ou paramètre `payout_id` si le contrat le prévoit. Contrôleur dans
  `payouts.controller.ts` ou fichier nouveau `operator-payout-justification.controller.ts`, enregistré dans
  `payouts.module.ts`.

## Subtask T033 — Tests

`apps/api/test/integration/platform-conversion/operator-payout.spec.ts` (fixtures de WP05, événement réglé avec deux
commerçants et des frais) :

1. droits : un droit prestataire = somme des trois, détail par partie ; droit plateforme à part ;
2. lot pour un commerçant ou l'organisateur : refusé ; pour le prestataire d'un montant faux : refusé ; exact :
   accepté, après double validation et confirmation (`settle_payout`) tous les droits sont à 0 ;
3. justificatif : une ligne par droit soldé, total = versement ;
4. après un passage en créance (écrit en SQL dans la fixture), droit réduit d'autant ; droit ≤ 0 : aucun versement ;
5. `LEGACY` : un versement à un commerçant fonctionne comme aujourd'hui.

## Validation (base `cashless_wp07`)

- Jest : ton fichier, puis `test/integration/payouts/` (tous verts sans retouche) et `test/unit/builders/closing`.
- Mutations : refus du bénéficiaire retiré côté serveur → la base refuse encore (le test le montre) ; somme exacte
  retirée côté serveur → idem ; branche `PLATFORM` de `forLedger` retirée → cas 1.

## Definition of Done

- Code et tests commités ; `tsc`, `eslint`, `prettier` verts.
- Compte rendu : forme des lignes constatée, champs manquants au contrat, fichiers à faire relire par une personne :
  `entitlements.ts`, `payout-action.ts`.

## Reviewer Guidance

- Tenter de payer un commerçant directement en `PLATFORM`, ou le prestataire d'un montant qui ne solde pas tout.
- `payouts/` existants verts sans changement d'attente.

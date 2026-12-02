---
work_package_id: WP03
title: Scénario de référence et fichiers générés
dependencies: [WP02]
requirement_refs:
- NFR-003
- C-002
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: Planning artifacts for this mission were generated on feat/retrait-remboursements. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/retrait-remboursements unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 17e023c9b678fd6980f22967cdc3645374df94bb
created_at: '2026-12-02T16:47:36.596009+00:00'
subtasks: [T014, T015, T016, T017]
phase: Phase 1 - Base de données
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/scenario_reference.json, packages/ledger-sql/gen_golden.py, packages/ledger-sql/gen_tests.py, packages/ledger-sql/tests_grand_livre_cashless.sql, packages/ledger-sql/scenario_reference_test.sql, apps/gateway/test/sales/reference-scenarios.spec.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 : Scénario de référence et fichiers générés

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role :
implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles, base de test, commandes, fin de lot : ne les
redemande pas ici), ce prompt, puis seulement :

- `<M>/interfaces.md` §1.2, §1.6 et §7 (fait foi) ; `<M>/spec.md` : NFR-003, C-002, SC-003 ;
- `<M>/contracts/database-changes.md` (« Refus attendus » : tout ce que 0104 et 0105 refusent) ;
- `packages/ledger-sql/scripts/check-generated.sh` (la commande de régénération et de contrôle) ;
- `packages/ledger-sql/gen_golden.py` l. 148-187 (statuts, `STEPS`, `steps_sql`, `refund_deadline`)
  ;
- `packages/ledger-sql/gen_tests.py` :
  `grep -nE "WALLET_REFUND|REFUND_WINDOW|BREAKAGE_REVERSAL|cash_due|L-ESP|late"` (l. ~321, 464,
  748-830, 945-950, 988 au 02/12) ;
- `packages/ledger-sql/scenario_reference.json` : transactions `refund:RF-0001` (l. ~1420) et
  `refund:RF-0002` (l. ~1455), paramètre « Frais de remboursement du solde » (l. 13), bloc
  `expected.after_closing` (l. ~1663) ;
- `apps/gateway/test/sales/reference-scenarios.spec.ts` l. 20-45 (`case 'WALLET_REFUND'`).

## Objective

La référence et les suites générées décrivent un événement sans remboursement : casse en tête du
règlement, cycle `… SETTLING → CLOSED`, six étapes dans l'ordre de `interfaces.md` §1.6. Les
invariants du grand livre (équilibre, positions, scellement) restent verts sur le scénario régénéré
(NFR-003). Les `.sql` générés ne sont **jamais** édités à la main (C-002) : on modifie
`scenario_reference.json`, `gen_golden.py`, `gen_tests.py`, on régénère.

## Branch Strategy

- Branche de planification et de fusion : `feat/retrait-remboursements`. Worktree alloué par lane
  (`lanes.json`) ; dépend de WP02 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>`
  d'abord (fiche, étape 3).
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude`
  `--mission retrait-remboursements-01M8VDPK`.

## Périmètre et arbitrages

- Fichiers : `owned_files` seulement. Les deux `.sql` générés ne bougent que par régénération : le
  `git diff` de chacun doit correspondre à une modification des sources, expliquée dans la note.
  Aucune migration, aucun `schema_grand_livre_cashless.sql`, aucun `post-roles.sql`.
- Le scénario rejoue les migrations 0104 et 0105 : base du lot jouée jusqu'à 0105 (WP02 fusionné
  dans la lane).
- Les blocs de `gen_tests.py` des domaines retirés sont **remplacés par le refus** correspondant de
  §1.2 (un test qui prouve l'absence, C-006), pas seulement supprimés. Les blocs d'un autre domaine
  ne changent pas d'attente.
- Écart accepté OP-N222 : la contestation tardive est un refus `CL003`, pas une écriture ; aucun
  autre écart.
- Si une expression du scénario dépend d'un compte supprimé (`L-ESP-A-RENDRE`) ou d'un paramètre
  retiré, ne réinvente rien : suis §7 ; ce que §7 ne couvre pas est signalé dans la note.

## Subtask T014 — `scenario_reference.json` sans remboursements

- Retire les transactions 41 (`refund:RF-0001`) et 42 (`refund:RF-0002`) et le paramètre « Frais de
  remboursement du solde ». Renumérote les transactions de façon continue (48 → 46) ; cherche tout
  renvoi par numéro (`grep -n '"no"'`, références croisées, `transactions` attendues, test de la
  passerelle) et corrige-les.
- Recalcule `expected.after_closing.balances` : les soldes des portefeuilles qui étaient remboursés
  (W02, W03) passent en casse à la transaction de casse (ex-tx 43), les parts organisateur /
  exploitant / `LEGAL_BREAKAGE` suivent les règles du scénario. Les frais de remboursement (TTC, HT,
  taxe collectée) disparaissent des comptes de produits et de taxe : recalcule-les aussi.
- Note : tableau « ancien solde → nouveau solde » par compte modifié, avec la raison (écriture
  retirée ou casse agrandie). Un solde modifié sans raison écrite est une erreur à corriger.
- Vérification d'équilibre : la somme des soldes attendus d'une même devise reste nulle (somme des
  `posting`).

## Subtask T015 — `gen_golden.py` : cycle et étapes

- Statuts de la boucle : `("LIVE", "CLOSING", "RECONCILING", "SETTLING", "CLOSED")`. Les six étapes
  dans l'ordre de §1.6 (`BREAKAGE, DEPOSIT_FORFEIT, PROMO_EXPIRY, PITCH_FEES, OPERATOR_FEE,
  PLATFORM_FEE`) sont toutes enregistrées **en `SETTLING`**, avant `CLOSED` ; `STEPS` perd
  `OPERATOR_FEE_REGULARIZATION` et suit cet ordre ; plus de `UPDATE event SET refund_deadline`. Le
  relevé PSP reste importé à l'entrée en `SETTLING`.
- Mets à jour les commentaires (« 1 à 3 en SETTLING, 4 à 7 en REFUND_WINDOW », échéance de
  remboursement).
- Les assertions finales restent : grand livre `LOCKED`, scellement vérifié, aucun solde restant à
  la clôture.

## Subtask T016 — `gen_tests.py` : blocs retirés remplacés par les refus

- Remplace par le refus correspondant (§1.2, mêmes codes) chaque bloc qui : écrit `WALLET_REFUND`
  (`CL001`), écrit `BREAKAGE_REVERSAL` (`CL001`), exerce les réclamations tardives (`CL024`,
  `check_late_claim`), passe par `REFUND_WINDOW` (transition `CL018`), appelle `refund_cash_due` ou
  nomme `L-ESP-A-RENDRE`.
- Les étapes de clôture du bloc E9 (l. ~748-795) suivent l'ordre §1.6, toutes en `SETTLING` ; le
  refus d'une étape hors phase reste `CL019`.
- Le décompte `pg_proc` (l. ~988,
  `forfeit_batch_deposits, refund_cash_due, consume_tap, ledger_unsettled, max_seq_jump`) passe de 5
  à 4 ; recompte aussi tout `plan(n)` que le générateur calcule en dur.
- Ajoute un cas par refus qui n'existait pas dans le générateur (contestation `p_late` : `CL003` ;
  écriture sur grand livre `LOCKED` en `BACKOFFICE` : `CL003`).

## Subtask T017 — Régénération, contrôle, test de la passerelle

- Depuis `packages/ledger-sql` : `python3 gen_tests.py` puis `python3 gen_golden.py` (commandes de
  `scripts/check-generated.sh`), puis `bash packages/ledger-sql/scripts/check-generated.sh` : sortie
  « suites pgTAP à jour », sans écart. Colle le `diffstat` des deux générés dans la note.
- `apps/gateway/test/sales/reference-scenarios.spec.ts` : retire le `case 'WALLET_REFUND'` (le type
  n'existe plus dans la référence) et tout renvoi par numéro changé par la renumérotation ; aucune
  attente d'une vente changée. Lance seulement cette suite :
  `npx jest test/sales/reference-scenarios.spec.ts --runInBand --forceExit` depuis `apps/gateway`,
  avec l'environnement de base du lot (fiche, section Jest) ; puis `eslint`, `prettier --check` et
  `npx tsc --noEmit -p apps/gateway/tsconfig.json`.

## Validation (base du lot `cashless_wp03`)

- `PGDATABASE=cashless_wp03 bash packages/ledger-sql/scripts/reset-db.sh`, puis `pgtap.sh` sur
  `tests_grand_livre_cashless.sql` et `scenario_reference_test.sql` (verts, plan tenu), puis une
  fois les suites touchées par les lots WP01 et WP02 pour constater qu'aucune ne dépend de la
  référence (sinon, signale).
- `check-generated.sh` propre ; `git status --short` limité aux six fichiers du lot.
- Mutations à noter (une par contrôle, au premier plan, `cmp` avec la sauvegarde) : ligne
  `refund:RF-0001` remise dans le JSON → `scenario_reference_test.sql` rouge (soldes ou rejeu) ;
  `REFUND_WINDOW` remis dans la boucle de statuts → rouge ; bloc `WALLET_REFUND` du générateur remis
  en `lives` → `tests_grand_livre_cashless.sql` rouge (`CL001`) ; un solde attendu décalé d'une
  unité → rouge ; édition à la main d'un générés → `check-generated.sh` rouge (puis rétablis par
  régénération).

## Definition of Done

- Les trois sources, les deux générés et le test de la passerelle commités ; `check-generated.sh`
  propre ; suites générées vertes ; test de la passerelle vert ; tableau des soldes recalculés dans
  la note ; mutations notées.
- Compte rendu : blocs de `gen_tests.py` remplacés (ancien → refus), blocs retirés sans équivalent
  et pourquoi, décompte `pg_proc`, renumérotation, points non couverts par §7. Aucun fichier à faire
  relire par une personne, sauf si une règle de sécurité a été touchée (le dire).

## Reviewer Guidance

- Régénérer toi-même (`check-generated.sh`) : aucun écart. Chercher une édition à la main (diff des
  générés sans diff des sources correspondant).
- Contrôler le tableau des soldes : chaque variation a une cause ; somme des soldes nulle ; casse en
  tête du règlement.
- Chercher un bloc d'un autre domaine dont l'attente a changé, ou un refus retiré sans remplaçant.
- Vérifier que la suite de la passerelle n'a perdu aucun cas de vente et que la renumérotation est
  complète.

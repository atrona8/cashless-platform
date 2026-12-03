---
work_package_id: WP03
title: Base - vues de la plateforme, versement unique, droits (0108)
dependencies: [WP02]
requirement_refs:
- FR-007
- FR-008
- FR-009
- NFR-001
- SC-002
- SC-003
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-conversion-uv-01M8VE70
base_commit: a62496c2f7c6818b140964547879cde92333cb64
created_at: '2026-12-03T16:07:32.228025+00:00'
subtasks: [T011, T012, T013, T014, T015]
phase: Phase 1 - Base de données
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent: [packages/ledger-sql/migrations/0108_platform_views_payout.sql, packages/ledger-sql/tests/tests_platform_views_payout.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0108_platform_views_payout.sql, packages/ledger-sql/tests/tests_platform_views_payout.sql, packages/ledger-sql/post-roles.sql, packages/ledger-sql/tests/tests_execute_grants.sql, packages/ledger-sql/tests/tests_definer_search_path.sql, packages/ledger-sql/tests/tests_default_acl.sql]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP03 : Base, vues de la plateforme, versement unique, droits (`0108`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E4), §1.1, §1.2, §1.6, §3 en entier ;
- `<M>/plan.md` « Précisions du plan » (points 3 et 4) ; `<M>/data-model.md` (vues, versement) ;
- `create_payout_batch` (`M/0085_payouts.sql:127-299`, seule définition), `settle_payout`
  (`M/0089_payout_failed_second_person.sql:8`) ; vues modèles `M/0102_backoffice_read_views.sql:24-100` ;
  `party_position` et `trial_balance` (KIT:913-937) ; `packages/ledger-sql/post-roles.sql` (forme des droits) ;
  suites `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`.

## Objective

La plateforme lit sa position par devise, la dette de chaque guichet, la couverture de l'émission par grand livre et
le justificatif du versement au prestataire. En `PLATFORM`, un lot de versements ne paie que le prestataire (un
versement qui solde exactement les droits des commerçants, de l'organisateur et du prestataire) ou la plateforme. Les
droits de toutes les fonctions et vues nouvelles de la mission sont posés. En `LEGACY`, rien ne change.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP02 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `owned_files` seulement. `post-roles.sql` est à **ce lot seul** ; aucune migration ne nomme un rôle.
- Vues `WITH (security_invoker = true)` : le cloisonnement par prestataire (RLS de `ledger`, `account`, `posting`)
  s'applique au lecteur. Une vue lisible d'un prestataire à l'autre est un écart de sécurité : ne le code pas.
- `create_payout_batch` : corps repris à l'identique pour `LEGACY` ; seule une branche `PLATFORM` s'ajoute.

## Subtask T011 — Vues

- `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification` : colonnes et sens de
  `interfaces.md` §1.6, grands livres `PLATFORM` seulement. `desk_debt.outstanding` = `in_cash_desks + in_transit`
  (les dépôts et passages en créance ont déjà réduit ces soldes : `deposited` et `written_off` sont informatifs, lus
  dans `journal_transaction` par type).
- `issuance_coverage.gap` = `converted − issued` (§1.6) ; les montants suivent la convention de signe du KIT.
- `operator_payout_justification` : une ligne par ligne de débit d'un `PAYOUT_INITIATED` dont le bénéficiaire est le
  prestataire, avec la partie titulaire du compte débité (`party_kind` depuis `party.kind`).

## Subtask T012 — `check_issuance_coverage`

- `check_issuance_coverage(p_ledger uuid) RETURNS bigint` : lit `gap` ; s'il est non nul, insère une anomalie
  `ISSUANCE_COVERAGE_GAP` (forme d'insertion : relis une fonction qui ouvre une anomalie, par exemple dans `M/0038`
  `PSP_TOPUP_NOT_CREDITED`) avec une clé idempotente `coverage:<ledger>:<date UTC>` ; renvoie `gap`.
  `SECURITY DEFINER`, `SET search_path = public, pg_temp`, `assert_tenant` du prestataire du grand livre en tête
  (comme les autres fonctions d'écriture du prestataire).

## Subtask T013 — `create_payout_batch` en `PLATFORM`

- Lis la fonction entière avant d'écrire. Branche `PLATFORM` (grand livre lu en tête) :
  - bénéficiaires admis : `OPERATOR` et `PLATFORM` (`CL001`, message §1.6, pour tout autre) ;
  - `OPERATOR` : le montant demandé égale la somme des `net_claim > 0` de `party_position` pour les commerçants,
    l'organisateur et le prestataire du grand livre (`CL055` existant sinon) ; le `PAYOUT_INITIATED` écrit **une
    ligne de débit par compte de droit** dont le solde le justifie (montant = part de ce compte), crédit total sur
    `L-VERS-ENCOURS` ; le bénéficiaire enregistré est le prestataire ;
  - `PLATFORM` : comportement actuel (droit de la plateforme).
- Les lignes sont aujourd'hui construites côté SQL ou reçues du serveur ? Relis `M/0085` et
  `API/ledger/builders/closing/payout.ts` : si le SQL reçoit les lignes du serveur, cette tâche ne fait que **les
  contrôler** (bénéficiaire, somme exacte, un compte de droit par ligne) et WP07 les construit. Écris dans la note
  laquelle des deux formes tu as trouvée ; `interfaces.md` §1.6 vaut pour le résultat.
- Un droit négatif (créance restante après un passage en créance, point 4 du plan) : le prestataire n'est pas payé
  tant que la somme est ≤ 0 (`CL055`).

## Subtask T014 — `post-roles.sql`

- `GRANT SELECT` des quatre vues au rôle applicatif lecteur (relis comment `sale_overview` est accordée) ;
  `GRANT EXECUTE` de `check_issuance_coverage`, `desk_debt_writeoff_open_at`, `ledger_desk_holder` au rôle qui en a
  besoin, `REVOKE … FROM PUBLIC` selon le modèle du fichier. Aucun droit plus large que celui d'une fonction voisine.

## Subtask T015 — pgTAP : `tests_platform_views_payout.sql` et suites de droits

1. Scénario `PLATFORM` (E4) : événement `PLATFORM`, deux achats PSP, deux achats en espèces, une vente, une
   contre-passation d'achat, fermeture de caisse, dépôt, casse, étapes de règlement : `issuance_coverage.gap = 0`
   à chaque étape ; `wallets_paid ≤ issued`.
2. Borne P4 : une transaction ne touche qu'un grand livre (tente un `post_transaction` dont une ligne vise un compte
   d'un autre grand livre : refus) ; `check_issuance_coverage` sur un écart provoqué en écrivant **en superutilisateur**
   une ligne fautive : anomalie ouverte, une seule par jour.
3. `desk_debt` : encaissé, arrêté, déposé, passé en créance, reste ; un dépôt n'émet jamais d'UV (borne P3).
4. Versement en `PLATFORM` : `MERCHANT` ou `ORGANIZER` refusé ; `OPERATOR` d'un montant faux : `CL055` ; montant
   exact : un `PAYOUT_INITIATED` dont les lignes soldent chaque droit ; `operator_payout_justification` liste chaque
   partie ; après `settle_payout`, `party_position` nul pour tous. `LEGACY` : comportement actuel (un cas témoin).
5. Cloisonnement : sous le prestataire A, les vues ne montrent rien du prestataire B.

Suites de droits à relancer et, si besoin, à compléter **dans les listes attendues** (seule modification admise) :
`tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql` ; puis `tests_payouts.sql`,
`tests_statements.sql`, les suites de WP01 et WP02 et les deux suites générées.

## Validation (base `cashless_wp03`)

- `reset-db.sh` puis `pgtap.sh` ; rejeu de toutes les migrations sur une base vierge (`reset-db.sh` le fait) puis
  `post-roles.sql` (lu par `migrate.ts`) sans erreur.
- Mutations : `security_invoker` retiré → cas 5 ; contrôle de bénéficiaire retiré → cas 4 ; somme exacte non
  contrôlée → cas 4 ; clé idempotente de l'anomalie retirée → cas 2.

## Definition of Done

- `0108_platform_views_payout.sql`, `post-roles.sql`, `tests_platform_views_payout.sql` et listes de droits commités ;
  `diff` de `create_payout_batch` dans la note ; mutations notées.
- Compte rendu : forme trouvée pour les lignes de versement (T013), droits accordés, fichiers à faire relire par une
  personne : `0108_platform_views_payout.sql`, `post-roles.sql`.

## Reviewer Guidance

- Vues : `security_invoker` présent ; lecture croisée impossible. Droits : aucun plus large que les voisins.
- Versement : impossible de payer en `PLATFORM` autre chose que le prestataire ou la plateforme ; somme exacte.

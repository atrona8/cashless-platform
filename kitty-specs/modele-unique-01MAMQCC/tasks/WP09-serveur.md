---
work_package_id: WP09
title: "Serveur sans double cas"
dependencies:
- WP01
- WP07
requirement_refs:
- FR-003
- FR-004
- FR-013
- C-001
- C-002
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
subtasks:
- T043
- T044
- T045
- T046
- T047
- T048
phase: Phase 3 - Retrait
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/
create_intent:
- docs/passation-MU/protection/WP09.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/ledger/types.ts
- apps/api/src/ledger/db/ledger-queries.ts
- apps/api/src/ledger/ledger-engine.service.ts
- apps/api/src/ledger/builders/festival/topup.ts
- "apps/api/src/payouts/**"
- apps/api/src/cash-sessions/desk-debt-writeoff-action.ts
- apps/api/src/cash-sessions/desk-debt.service.ts
- "apps/api/src/other-payments/**"
- apps/api/src/closing/calculators/calculator.ts
- apps/api/src/events/events.dto.ts
- apps/api/src/events/events.service.ts
- apps/api/src/events/status/status.service.ts
- "apps/api/test/unit/builders/**"
- "apps/api/test/unit/ledger/**"
- apps/api/test/integration/end-to-end/x-roles-cases/payouts.cases.ts
- docs/passation-MU/protection/WP09.md
role: implementer
---
# WP09 : Serveur sans double cas

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `git grep -nE 'funds_?[mM]odel|LEGACY' apps/api/src` : tous les fichiers rendus sont à toi
- `payouts/payouts.service.ts:80-100, 300-370`, `payout-action.ts:40-60, 125-170, 310-330, 400-450`, `payout-target.ts`, `entitlements.ts`
- `closing/calculators/calculator.ts:80-100`
- `<M>/contracts/contract-delta.md` R1, R3 à R5

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Le serveur ne connaît plus de modèle : une seule branche partout, `funds_model` absent des réponses, et aucun droit de versement hérité de l'ancien modèle.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP01, WP07 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T043 : Moteur

- Retire `FundsModel` et `BuildContext.fundsModel` ; `creditWallet` passe toujours par `C-CONVERSION` ; `buildTopupOther` n'a plus de refus de modèle.
- `calculator.ts:91` calcule la clôture avec `fundsModel: 'LEGACY'` codé en dur. Avant de le retirer, prouve par un test que les lignes de chaque calculateur sont identiques. Une différence est un défaut réel : arrête et signale.

## Sous-tâche T044 : Versements

- `scoped` : prestataire `OPERATOR_ADMIN`, plateforme `PLATFORM_ADMIN`, personne d'autre. `PAYOUT_ROLES` et `PAYOUT_ROLES_BY_BENEFICIARY` perdent `ORGANIZER_ADMIN`.
- `confirm` : la branche qui réglait un versement à une personne disparaît ; tout résultat passe par `enterResult` puis une seconde personne. `confirmPayout` : `PLATFORM_ADMIN` seul, garde `PlatformPayoutGuard` ou équivalente, connexion récente.
- `entitlements.ts` : une seule lecture. `payout-target.ts` : plus de `fundsModel`. Garde les refus d'isolement tels quels, `404` et `403` compris.
- Les bénéficiaires `MERCHANT` et `ORGANIZER` ne sont plus payables : vérifie que la demande est refusée comme aujourd'hui sur un événement `PLATFORM`.

## Sous-tâche T045 : Dette du guichet, achats « Autre », clôture

- `desk-debt.service.ts` et `desk-debt-writeoff-action.ts` : plus de cas à zéro. `other-payments/` : `OTHER_PAYMENT_NOT_ALLOWED` ne garde que ses causes vivantes. `status.service.ts:80` : commentaire et branche.

## Sous-tâche T046 : Événements

- `funds_model` quitte la réponse et l'insertion : le défaut de la base suffit. `events.spec.ts` : l'attente devient « le champ est absent » ; un corps qui l'envoie reste traité comme toute clé inconnue. Retouche hors carte, à noter.

## Sous-tâche T047 : Rôles et tests unitaires

- `x-roles-cases/payouts.cases.ts` : le monde de la matrice est désormais conforme ; retire la dérogation `LEGACY_ONLY` et vérifie réellement chaque rôle, admis ou refusé.
- `test/unit/builders/**` : garde les cas du modèle unique ; une ligne de table par cas retiré.

## Sous-tâche T048 : Contrôle final

- `git grep -nE 'funds_?[mM]odel|LEGACY' apps/api/src` ne rend rien, hors un `LEGACY` sans rapport, nommé dans la note. Typecheck, lint, suites `payouts`, `platform-conversion`, `closing`, `cash-sessions`, `other-payments`, `events`, `scenario`, `x-roles-matrix`.

## Definition of Done

- Suites citées vertes, `x-roles-matrix` comprise
- Aucune lecture de `funds_model` dans l'API : WP13 peut supprimer la colonne
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : `payouts.service.ts`, `payout-target.ts`, `payout-action.ts`.
- Retirer une condition peut ouvrir un droit : pour chaque condition retirée, dis quel rôle passait et quel rôle passe.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Un `ORGANIZER_ADMIN` ou un `OPERATOR_ADMIN` qui règle, exporte ou lit un versement au-delà du contrat
- Un résultat enregistré par une seule personne, par rejeu ou en parallèle
- Un prestataire qui lit le versement d'un autre

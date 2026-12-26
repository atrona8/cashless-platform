---
work_package_id: WP06
title: Scénario de référence dans le modèle unique
dependencies:
- WP02
requirement_refs:
- FR-006
- FR-007
- NFR-001
- C-004
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: e75f0972069eeda995fc55e4856c5f43dd890c40
created_at: '2026-12-24T20:47:12.229704+00:00'
subtasks:
- T026
- T027
- T028
- T029
- T030
- T031
phase: Phase 2 - Tests au vert
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- docs/passation-MU/protection/WP06.md
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/scenario_reference.json
- packages/ledger-sql/gen_golden.py
- packages/ledger-sql/scenario_reference_test.sql
- packages/ledger-sql/moteur_ecritures_reference.py
- apps/api/test/scenario/**
- docs/passation-MU/protection/WP06.md
role: implementer
---
# WP06 : Scénario de référence dans le modèle unique

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `packages/ledger-sql/scenario_reference.json` (46 transactions) et `gen_golden.py` en entier
- SPEC §5.2 à §5.4, §12.1, §16 ; ADR-309, ADR-313, ADR-413
- `apps/api/test/scenario/` en entier ; `apps/api/src/closing/calculators/`
- `packages/ledger-sql/tests/tests_platform_views_payout.sql`

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Le scénario chiffré joue le modèle unique dans l'ordre de clôture en vigueur, avec un seul versement au prestataire. La base et le serveur en tirent les mêmes lignes. Il échoue sur l'existant, pour une raison notée.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T026 : Preuve rouge

- Réécris le scénario puis joue-le sur une base arrêtée à `0145` avec le défaut d'alors : note la première transaction qui échoue et son code (US2, scénario 1).

## Sous-tâche T027 : Comptes et recharges

- Titulaires : `A-PSP-*` et `A-BANQUE` à `PLT` ; `A-CAISSE-C1` et `A-TRANSIT` à `ORG`, détenteur du guichet. Émetteur et `funds_holder_id` : `PLT`. Ajoute `C-CONVERSION`.
- Transactions 1 à 4 et 6 : chaque recharge passe par `C-CONVERSION`, qui revient à zéro. Transactions 5 et 7 à 25 : mêmes montants.

## Sous-tâche T028 : Clôture dans l'ordre d'ADR-309

- Après `CASH_CLOSE`, anomalie, dépôt des espèces et trois virements PSP (avant `SETTLING`) : casse, cautions acquises, expiration des crédits offerts, droits de place, frais du prestataire, redevance.
- Aujourd'hui la casse (41 à 43) vient après des versements par bénéficiaire (33 à 40) : ces versements disparaissent. Reste un versement au prestataire, égal à la somme signée des droits des commerçants, de l'organisateur et du prestataire. La part de la plateforme se traite comme le code le fait aujourd'hui pour un événement `PLATFORM` ; ne l'invente pas.
- Garde un versement échoué puis refait : c'est le seul cas de référence de `PAYOUT_FAILED`.

## Sous-tâche T029 : Contrôle par une seconde méthode

- Calcule à la main, dans `WP06.md` : argent reçu, moins les frais PSP, moins les manques de caisse, égale les droits versés plus les soldes restants. Avec les montants actuels : 100 000 d'UV payées et 2 000 de caution en espèces, 1 175 de frais PSP, 200 de manque de caisse.
- Vérifie `issuance_coverage` à zéro et `party_position` soldée. Un écart d'un franc se cherche, il ne s'ajuste pas.

## Sous-tâche T030 : Générateur

- `gen_golden.py` : grand livre et comptes du modèle unique ; option `--from-xlsx` et `extract_from_xlsx` retirées (plan, P9) ; étapes dans l'ordre. Régénère, `check:generated` vert, nombre d'assertions au moins égal.
- `python3 moteur_ecritures_reference.py` vert.

## Sous-tâche T031 : Scénario dans l'API

- `apps/api/test/scenario/` : `fixture.ts` et `commands.ts` suivent le nouveau JSON ; `api-config-fixture.ts` ne ramène plus l'événement à `LEGACY` ; `closing-prep.ts` et `closing-journey.spec.ts` suivent l'ordre réel.
- Le moteur du serveur produit les mêmes lignes que le JSON, montant par montant.

## Definition of Done

- `scenario_reference_test.sql` et `apps/api/test/scenario/**` verts
- Contrôle par la seconde méthode écrit dans `WP06.md`
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : montants du scénario, générateur.
- Si un calcul du serveur ne donne pas le montant de la SPEC, c'est peut-être un défaut réel : arrête et signale.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Des soldes attendus recopiés du résultat au lieu d'être calculés
- Une étape hors ordre acceptée par la base
- Le cas `PAYOUT_FAILED` disparu

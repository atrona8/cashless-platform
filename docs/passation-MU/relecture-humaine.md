# Relecture par une personne (mission MU)

Déclarée par le porteur le 25/12/2026. Un fichier modifié après le commit indiqué est à relire sur sa différence
(`git diff <commit> -- <fichier>`), avant la fusion.

| Lot | Fichiers relus | Commit relu |
|---|---|---|
| WP07 | `0147_single_funds_model_functions.sql` ; `post-roles.sql`, droits de la vue de détail | `223e0fc54`, `3884e4684` |
| WP08 | `0148_psp_settlement.sql` ; `post-roles.sql` §31 | `5b75d3ee7` |
| WP09 | `payouts.service.ts`, `payout-target.ts`, `payout-action.ts`, `entitlements.ts` | `ff6bf7d6f` |

Après la relecture de WP09 : un seul commentaire corrigé dans `payout-action.ts` (« participation » retiré), aucun code ; rien à relire.

Encore à relire : WP10 (accès de la plateforme à une demande de virement, ADR-430 ; opérations du virement PSP) et tout fichier
que les lots suivants signalent.

Fichiers de WP10 à relire, au commit `37830ddd5` : `approval-target.ts`, `approval.controller.ts`, `idempotency.interceptor.ts`,
`psp-settlement-action.ts`, `psp-settlement-target.ts` (tous sous `apps/api/src/`).

Fichiers de WP11 à relire, au commit `4438a9357` (sous `apps/back-office/src/`) : `server/bff/operations.ts`, `lib/api/use-write.ts`,
`components/write-dialog.tsx`, `features/psp-settlements/`, et dans `features/approvals/` : `reauth-read.tsx`, `approval-detail.tsx`,
`payload-summary.tsx`.

Fichiers de WP12 à relire, au commit `edf05866d` (configuration PSP de la plateforme insérée en base, OP-N237) : `seedEvent` de
`tools/demo-data/seed-platform-demo.ts`, `seedPspConfigurations` de `tools/demo-data/seed-demo.ts`, `configurationsPlateforme` de
`tools/activite-simulee/generer.ts`.

Fichiers de WP13 à relire, au commit `9858929df` (sous `packages/ledger-sql/`) : `migrations/0149_drop_funds_model.sql`,
`scripts/check-schema.sh`, section des droits de `schema_consolide.sql`.

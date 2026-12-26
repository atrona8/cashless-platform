# Relecture par une personne (mission MU)

Déclarée par le porteur le 25/12/2026 (WP07 à WP09) et le 26/12/2026 (WP10 à WP13). Un fichier modifié après le commit indiqué est à relire sur sa différence
(`git diff <commit> -- <fichier>`), avant la fusion.

| Lot | Fichiers relus | Commit relu |
|---|---|---|
| WP07 | `0147_single_funds_model_functions.sql` ; `post-roles.sql`, droits de la vue de détail | `223e0fc54`, `3884e4684` |
| WP08 | `0148_psp_settlement.sql` ; `post-roles.sql` §31 | `5b75d3ee7` |
| WP09 | `payouts.service.ts`, `payout-target.ts`, `payout-action.ts`, `entitlements.ts` | `ff6bf7d6f` |
| WP10 | `approval-target.ts`, `approval.controller.ts`, `idempotency.interceptor.ts`, `psp-settlement-action.ts`, `psp-settlement-target.ts` (`apps/api/src/`) | `37830ddd5` |
| WP11 | `server/bff/operations.ts`, `lib/api/use-write.ts`, `components/write-dialog.tsx`, `features/psp-settlements/`, et dans `features/approvals/` : `reauth-read.tsx`, `approval-detail.tsx`, `payload-summary.tsx` (`apps/back-office/src/`) | `4438a9357` |
| WP12 | `seedEvent` (`seed-platform-demo.ts`), `seedPspConfigurations` (`seed-demo.ts`), `configurationsPlateforme` (`generer.ts`) | `edf05866d` |
| WP13 | `0149_drop_funds_model.sql`, `check-schema.sh`, droits de `schema_consolide.sql` | `9858929df` |

Après la relecture de WP09 : un seul commentaire corrigé dans `payout-action.ts` (« participation » retiré), aucun code ; rien à relire.

WP10 à WP13 : relecture déclarée par le porteur le 26/12/2026, avant la fusion de la PR #87. Contrôle fait le même jour : aucun de ces
fichiers n'a changé entre le commit relu et `main` (`5dd92410b`).

**Reste à relire** : `packages/ledger-sql/migrations/0146_single_funds_model_guard.sql` (WP02), au commit `32a1fdfd7`. Oublié dans cette
liste jusqu'à la revue post-fusion, donc fusionné sans relecture déclarée (OP-N406).

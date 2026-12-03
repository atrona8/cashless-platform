# Contrat — changements de `openapi.yaml`

Décisions : ADR-307 (refonte), ADR-308 (cette mission), accord du porteur du 01/12/2026 (D3, D5).

| Élément | Changement |
|---|---|
| `requestDebitAuthorityChange` | `x-release: V2` pour la cible `EDGE` (décrit) ; réponse `422` avec le code `GATEWAY_V2_ONLY` ajoutée ; la reprise forcée vers le central reste V1 |
| `getCurrentEdgeHandover`, `ackEdgeHandover`, `releaseEdgeHandover`, `getEdgeReplicationFeed`, `submitEdgeSyncBatch` | `x-release: V2` ; description : processus `edge` non démarré en V1 |
| `ProblemCode` | ajout de `GATEWAY_V2_ONLY` |
| `cash_topup_offline` (schémas de la politique hors ligne) | `deprecated: true`, description « toujours faux ; recharge en espèces hors ligne retirée (SPEC 2.0) » ; champ gardé |
| `getDebitAuthority` | inchangé |

`contract-baseline.json` : ces ajouts inscrits avec la ligne de décision (ADR-308). Types générés (TypeScript, Dart)
régénérés. Équipes clientes prévenues avant la fusion.

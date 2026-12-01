# Contrat — garde en base de la passerelle (migration 0103)

| Appel | Interrupteur fermé | Interrupteur ouvert |
|---|---|---|
| `register_edge_gateway(...)` | `RAISE` SQLSTATE `CL070`, message « passerelle locale reportée en V2 (ADR-304) », rien d'écrit | comportement d'origine |
| `edge_grant_authority(...)` | idem | comportement d'origine |
| `get_debit_authority(...)` | inchangé (`CENTRAL`) | inchangé |
| `force_central_authority_approved(...)` | inchangé | inchangé |
| `INSERT/UPDATE/DELETE` sur `gateway_v2_switch` par un rôle `cashless_*` | refusé (droits) | refusé (droits) |

Traduction API : `CL070` → `422 GATEWAY_V2_ONLY` (`apps/api/src/errors/sqlstate-map.ts`).

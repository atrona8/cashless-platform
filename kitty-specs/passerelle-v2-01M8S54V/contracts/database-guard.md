# Contrat — garde en base de la passerelle (migration 0103)

Interrupteur par prestataire (amendement du 02/12/2026, voir `data-model.md`). Colonnes « fermé / ouvert » : état
de l'interrupteur du prestataire concerné.

| Appel | Interrupteur fermé | Interrupteur ouvert |
|---|---|---|
| `register_edge_gateway(...)` | `RAISE` SQLSTATE `CL070`, message « passerelle locale reportée en V2 (ADR-304) », rien d'écrit | comportement d'origine |
| `edge_grant_authority(...)` | idem | comportement d'origine |
| `edge_ack_handover(...)` | idem | comportement d'origine |
| `gateway_v2_enabled(p_operator)` | `false` | `true` (pour ce prestataire seulement) |
| `gateway_v2_any_enabled()` | `false` si aucune ligne ouverte | `true` |
| `get_debit_authority(...)` | inchangé (`CENTRAL`) | inchangé |
| `force_central_authority_approved(...)` | inchangé | inchangé |
| `INSERT/UPDATE/DELETE` sur `gateway_v2_switch` par un rôle `cashless_*` | refusé (droits) | refusé (droits) |

Traduction API : `CL070` → `422 GATEWAY_V2_ONLY` (`apps/api/src/errors/sqlstate-map.ts`).

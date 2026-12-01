# Data Model — Passerelle locale reportée en V2

## gateway_v2_switch (nouvelle, migration 0103)

| Colonne | Type | Règle |
|---|---|---|
| `singleton` | boolean | clé primaire, `CHECK (singleton)` : une ligne au plus |
| `enabled` | boolean | non nul ; vrai = garde ouverte (bases de test seulement) |
| `changed_at` | timestamptz | défaut `now()` |

- Propriétaire : rôle propriétaire de la base. **Aucun GRANT** à un rôle `cashless_*` (y compris `cashless_app`,
  `cashless_edge`, `cashless_edgeadmin`). Absence de ligne = fermé.
- Lecture : `gateway_v2_enabled() RETURNS boolean`, SECURITY DEFINER, `search_path = public, pg_temp`, STABLE.

## Fonctions gardées (CREATE OR REPLACE dans 0103)

| Fonction | Origine | Garde |
|---|---|---|
| `register_edge_gateway` | 0058 | CL070 si `NOT gateway_v2_enabled()`, avant tout effet |
| `edge_grant_authority` | 0059 | idem |
| autres écritures de l'autorité vers `EDGE` | inventaire au lot (R-02) | idem |

## Invariants

- Interrupteur fermé : aucune nouvelle ligne de passerelle, autorité de tout grand livre `CENTRAL` après tout appel.
- Un refus CL070 n'écrit rien (NFR-002).

## Inchangés

- `offline_policy.cash_topup_offline` : contrainte `offline_policy_cash_topup_off` gardée ; champ marqué obsolète au
  contrat.

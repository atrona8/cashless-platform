# Data Model — Passerelle locale reportée en V2

## gateway_v2_switch (nouvelle, migration 0103)

Interrupteur **par prestataire** (amendement du 02/12/2026 au /spec-kitty.tasks : les suites Jest tournent en parallèle
sur une base partagée ; un interrupteur global ouvert par une suite de la passerelle fausserait les tests du refus.
Renforcement par rapport à D1 : l'ouverture ne vaut que pour un prestataire).

| Colonne | Type | Règle |
|---|---|---|
| `operator_id` | uuid | clé primaire, référence `party(id)` (prestataire) |
| `enabled` | boolean | non nul ; vrai = garde ouverte pour ce prestataire (bases de test seulement) |
| `changed_at` | timestamptz | défaut `now()` |

- Propriétaire : rôle propriétaire de la base. **Aucun droit de table** à un rôle `cashless_*` (y compris
  `cashless_app`, `cashless_edge`, `cashless_edgeadmin`). Absence de ligne = fermé.
- Lecture : `gateway_v2_enabled(p_operator uuid) RETURNS boolean` et `gateway_v2_any_enabled() RETURNS boolean`,
  SECURITY DEFINER, `search_path = public, pg_temp`, STABLE. EXECUTE : `gateway_v2_enabled` à `cashless_app` (refus en
  amont de l'API) ; `gateway_v2_any_enabled` à `cashless_edge` (garde de démarrage hors production). Ni l'une ni l'autre
  n'écrit.

## Fonctions gardées (CREATE OR REPLACE dans 0103)

| Fonction | Origine | Garde |
|---|---|---|
| `register_edge_gateway` | 0094 (dernière définition) | CL070 si `NOT gateway_v2_enabled(p_operator)`, avant tout effet |
| `edge_grant_authority` | 0059 | CL070 si `NOT gateway_v2_enabled(tenant_of_ledger(p_ledger))`, après `assert_tenant`, avant tout effet |
| `edge_ack_handover` | 0059 | CL070 si `NOT gateway_v2_enabled(<prestataire de la passerelle>)` (passerelle déjà inscrite, handover GRANTED préexistant) |

Seules ces trois enveloppes sont exécutables par un rôle applicatif sur ce chemin (`post-roles.sql` §9c à 9e) ; les
fonctions brutes du kit (`grant_edge_authority`, `set_debit_authority`, `ack_edge_handover`) restent révoquées des rôles
applicatifs et **non gardées** : la suite de référence générée (`tests_grand_livre_cashless.sql`, priorité 1 de
`SPECIFICATION.md` §0.3) les appelle en propriétaire. Aucun déclencheur sur `ledger` ni `edge_gateway` (il casserait
cette suite).

## Invariants

- Interrupteur fermé : aucune nouvelle ligne de passerelle, autorité de tout grand livre `CENTRAL` après tout appel.
- Un refus CL070 n'écrit rien (NFR-002).

## Inchangés

- `offline_policy.cash_topup_offline` : contrainte `offline_policy_cash_topup_off` gardée ; champ marqué obsolète au
  contrat.

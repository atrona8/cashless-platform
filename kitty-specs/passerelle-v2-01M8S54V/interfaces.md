# Interfaces entre lots — Passerelle locale reportée en V2 (mission A)

Ce fichier fait foi sur les noms, signatures, codes et chemins partagés entre lots. Un lot qui a besoin d'un nom
absent d'ici le signale dans son compte rendu ; il ne l'invente pas.

## 1. Base de données (WP01)

### 1.1 Migration

- Fichier : `packages/ledger-sql/migrations/0103_gateway_v2_guard.sql` (premier numéro libre sur `main` : 0102 est
  le dernier). En-tête : mission, lot, ADR-304 (P10), ADR-307, ADR-308, D1 et l'amendement « par prestataire ».
- **Aucun nom de rôle `cashless_*`** dans la migration (pas de `GRANT`/`REVOKE … TO cashless_*`) : sur une base
  neuve, ces rôles n'existent qu'après la série. Seuls `REVOKE ALL … FROM PUBLIC` y figurent. Droits : `post-roles.sql`.

### 1.2 Table de l'interrupteur

```sql
CREATE TABLE gateway_v2_switch (
  operator_id uuid PRIMARY KEY REFERENCES party(id),
  enabled     boolean NOT NULL,
  changed_at  timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON gateway_v2_switch FROM PUBLIC;
```

- Absence de ligne = fermé. Aucune ligne n'est insérée par la migration.
- Aucun droit de table à aucun rôle applicatif (`post-roles.sql` retire explicitement ce que `roles.sql` aurait
  accordé par défaut : `REVOKE ALL ON gateway_v2_switch FROM cashless_app, cashless_platform, …` — vérifier la liste
  des rôles qui reçoivent des droits par défaut dans `roles.sql`).
- RLS : sans objet (aucun rôle applicatif n'y accède).
- Les prestataires sont des lignes de `party` (correction du 02/12/2026, vue par WP01 : il n'y a pas de table
  `operator`).

### 1.3 Fonctions de lecture

```sql
gateway_v2_enabled(p_operator uuid) RETURNS boolean      -- STABLE SECURITY DEFINER, search_path = public, pg_temp
gateway_v2_any_enabled() RETURNS boolean                  -- STABLE SECURITY DEFINER, search_path = public, pg_temp
```

- `gateway_v2_enabled` : `coalesce((SELECT enabled FROM gateway_v2_switch WHERE operator_id = p_operator), false)`.
  N'appelle pas `assert_tenant` (lecture d'un booléen, appelée par les enveloppes après leur propre `assert_tenant`).
- `gateway_v2_any_enabled` : `EXISTS (SELECT 1 FROM gateway_v2_switch WHERE enabled)`.
- `REVOKE ALL ON FUNCTION … FROM PUBLIC` dans la migration. Dans `post-roles.sql` :
  `GRANT EXECUTE ON FUNCTION gateway_v2_enabled(uuid) TO cashless_app` ;
  `GRANT EXECUTE ON FUNCTION gateway_v2_any_enabled() TO cashless_edge`. Rien d'autre.

### 1.4 Garde

- SQLSTATE **`CL070`**, message exact : `Passerelle locale reportée en V2 (ADR-304)`.
- Posée par `CREATE OR REPLACE FUNCTION` (même signature, même type de retour, mêmes attributs, **corps d'origine
  repris à l'identique** après la garde) sur les trois enveloppes exécutables par un rôle applicatif :

| Fonction | Dernière définition | Prestataire testé | Place de la garde |
|---|---|---|---|
| `register_edge_gateway(uuid, uuid, text, text, bytea, bytea, bytea, text, text)` | `0094` | `p_operator` | juste après `PERFORM assert_tenant(p_operator)`, avant tout verrou ou écriture |
| `edge_grant_authority(uuid, uuid, uuid)` | `0059` | `tenant_of_ledger(p_ledger)` | juste après les deux `assert_tenant`, avant le verrou |
| `edge_ack_handover(uuid, uuid, bigint, bigint)` | `0059` | prestataire de la passerelle (`tenant_of_gateway(p_gateway)` ou `g.operator_id` après `edge_bind_gateway`) | avant toute écriture |

- Vérifier par `grep -n "FUNCTION <nom>" packages/ledger-sql/migrations/*.sql` qu'aucune migration postérieure ne
  redéfinit ces fonctions ; reprendre la **dernière** définition.
- `CREATE OR REPLACE` garde l'OID : les `GRANT` existants de `post-roles.sql` (§9c, 9d, 9e) restent valables.
- **Non gardées, volontairement** : `grant_edge_authority`, `set_debit_authority`, `ack_edge_handover` (fonctions
  brutes du kit, révoquées de tout rôle applicatif, appelées en propriétaire par la suite de référence générée
  `tests_grand_livre_cashless.sql`). Aucun déclencheur sur `edge_gateway`, et sur `ledger` **seulement** celui de §1.4 bis.

### 1.4 bis Création d'un grand livre (ajout du 02/12/2026, relecture de WP01)

- Constat : `cashless_app` a `INSERT` sur `ledger` (droit du kit, `roles.sql`), colonnes `debit_authority`,
  `authority_epoch` et `edge_gateway_id` comprises : il peut créer un grand livre déjà sous autorité `EDGE` sans passer
  par la garde (FR-002 non tenu). Aucun chemin légitime ne crée un grand livre en `EDGE` (suite de référence,
  migrations, API, tests : tous en `CENTRAL` par défaut).
- Garde : déclencheur `BEFORE INSERT ON ledger FOR EACH ROW`, fonction `ledger_insert_central_only()` (SECURITY
  DEFINER, `search_path = public, pg_temp`) : si `NEW.debit_authority IS DISTINCT FROM 'CENTRAL'` ou
  `NEW.edge_gateway_id IS NOT NULL`, et que `NOT gateway_v2_enabled(NEW.operator_id)`, `RAISE … USING ERRCODE =
  'CL070'` (même message). `UPDATE` non concerné (aucun droit `UPDATE` applicatif ; la suite de référence bascule par
  `set_debit_authority`, en propriétaire).
- Dans la migration 0103 (WP01, cycle 2). Les fonctions de déclencheur ne sont exécutables par aucun rôle applicatif
  (`REVOKE ALL … FROM PUBLIC`). Si `tests_definer_trigger_writers.sql` recense les déclencheurs SECURITY DEFINER,
  l'y ajouter.
- Retrait du droit `INSERT` de `cashless_app` sur `ledger` : écarté ici (l'API peut en dépendre) ; à étudier hors
  mission, consigné par WP06.
- Inchangées : `get_debit_authority`, `force_central_authority_approved`, `request_edge_release`, `fail_edge_grant`,
  `fail_edge_release`, toutes les fonctions de réplication et de lot.

### 1.5 Ouvrir l'interrupteur dans un test (propriétaire seulement)

```sql
INSERT INTO gateway_v2_switch (operator_id, enabled) VALUES ($1, true)
  ON CONFLICT (operator_id) DO UPDATE SET enabled = true, changed_at = now();
```

- pgTAP : dans la transaction de la suite (annulée par `ROLLBACK`), pour le prestataire de la suite.
- Jest : par la connexion propriétaire, pour le prestataire **du test** seulement, jamais pour un prestataire fixe
  partagé ; ne jamais refermer ni supprimer la ligne d'un autre prestataire.

## 2. API (WP03, WP04)

### 2.1 Code d'erreur

- `apps/api/src/errors/sqlstate-map.ts` : `CL070: { code: 'GATEWAY_V2_ONLY', status: 422 }`.
- `GATEWAY_V2_ONLY` est ajouté à `ProblemCode` par WP02 (types régénérés dans `packages/contracts/generated/`).

### 2.2 Refus en amont de la bascule

- `requestDebitAuthorityChange` (service `apps/api/src/debit-authority/debit-authority.service.ts`) : si la cible est
  `EDGE` et que `SELECT gateway_v2_enabled($operator)` (connexion `cashless_app` du service) rend `false`, lever
  l'erreur du domaine qui produit `422 GATEWAY_V2_ONLY` **avant** toute création de demande d'approbation, toute
  écriture et tout appel à `edge_grant_authority`. La garde en base reste la défense de dernier rang.
- La reprise forcée vers le central (`force_central_authority_approved`) et `getDebitAuthority` ne changent pas.

### 2.3 Garde de démarrage du processus `edge` de l'API (WP04)

- Fichier nouveau : `apps/api/src/edge/gateway-v2-startup.ts`, exporte :

```ts
export class GatewayV2StartupRefusedError extends Error {} // name = 'GatewayV2StartupRefusedError'
export const GATEWAY_V2_REFUSAL = 'processus edge refusé : passerelle locale reportée en V2 (ADR-304)';
export function assertEdgeProcessAllowed(production: boolean): void; // production → refus, sans connexion
export async function assertGatewaySwitchOpen(
  query: (sql: string) => Promise<{ rows: Array<{ open: boolean }> }>,
): Promise<void>; // hors production : SELECT gateway_v2_any_enabled() AS open ; false → refus
```

- Production = `config.production` de `apps/api/src/config/config.ts` (le drapeau que `processes/bootstrap.ts` passe
  déjà à `assertNoFakeInProduction`) ; ne pas relire `NODE_ENV` soi-même.
- Appel : dans `serve` de `apps/api/src/processes/bootstrap.ts`, pour `options.listener === 'edge'` seulement
  (c'est ce que lancent `main.edge.ts` **et** la fixture `startEdge` des tests) :
  1. `assertEdgeProcessAllowed(transport.production)` juste après `loadConfig()`, **avant** `NestFactory.create`
     (aucune connexion, aucun port) ;
  2. hors production, `assertGatewaySwitchOpen(...)` avant `app.listen`, par une connexion `cashless_edge` brève
     (`DATABASE_URL_EDGE`) fermée aussitôt, ou par le pool du processus s'il est déjà ouvert à ce moment.
- `main.edge.ts` ne change pas (sauf commentaire).
- Fixture `startEdge` (`apps/api/test/support/edge-fixtures.ts`, propriété de WP03) : WP04 y ajoute, en retouche hors
  carte nommée, l'ouverture de l'interrupteur d'un prestataire **dédié** au démarrage du processus (créé une fois,
  jamais utilisé par un test de refus), pour que `gateway_v2_any_enabled()` soit vrai. Le refus « aucun interrupteur
  ouvert » se prouve par un test unitaire avec une requête injectée, pas sur la base partagée.

### 2.4 Garde de démarrage de la passerelle (`apps/gateway`, WP04)

- Règle de production ajoutée dans `apps/gateway/src/processes/startup-guard.ts` (temps 1, sans connexion) :
  en production, violation `GATEWAY_V2: passerelle locale reportée en V2 (ADR-304)`, toujours.
- Hors production : aucun changement (les tests manuels de la passerelle démarrent).

## 3. Contrat (WP02)

- `x-release: V2` sur : `getCurrentEdgeHandover`, `ackEdgeHandover`, `releaseEdgeHandover`,
  `getEdgeReplicationFeed`, `submitEdgeSyncBatch` ; sur `requestDebitAuthorityChange`, `x-release` reste celui
  d'aujourd'hui (l'opération sert aussi la reprise forcée, V1) et la description dit que la cible `EDGE` est V2.
- Réponse `422` ajoutée à `requestDebitAuthorityChange` avec `GATEWAY_V2_ONLY` nommé dans la description.
- `ProblemCode` : ajout de `GATEWAY_V2_ONLY` (enum et puce de statut, `422`).
- `cash_topup_offline` (tous les schémas de la politique hors ligne) : `deprecated: true`, description
  « Toujours faux. Recharge en espèces hors ligne retirée (SPEC 2.0, ADR-307). » ; champ gardé, `required` inchangé.
- `tools/contract-stability/contract-baseline.json` : chaque ajout inscrit avec la décision (ADR-307, ADR-308).

## 4. CI (WP05)

- Job `gateway-e2e` retiré de `.github/workflows/ledger-tests.yml` ; le scan Trivy de l'image de la passerelle part
  avec lui (image V2).
- Les gardes du workflow encore utiles (épinglage des actions par SHA) doivent tourner dans un job restant.

## 5. Numéros réservés (WP06)

- **ADR-308** : interrupteur de test (D1) et son amendement « par prestataire » ; garde CL070.
- **OP-N218** : interrupteur ouvrable par le propriétaire de la base (risque accepté le 01/12/2026).
- **OP-N219** : collision des SQLSTATE CL065 à CL069 (et CL070) entre `main` et la SPEC 2.0 cible.
- OP-N100 à OP-N113 : reclassés V2 (colonne « lève » → « V2 »), non levés.

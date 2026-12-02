# Implementation Plan: Passerelle locale reportée en V2 (mission A de la refonte SPEC 2.0)

**Branch**: `feat/passerelle-v2` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/passerelle-v2-01M8S54V/spec.md`

## Summary

Désactiver la passerelle locale en V1 sans supprimer son code (SPEC 2.0 §9.7, ADR-304 P10, ADR-307) : une garde en base
refuse l'inscription d'une passerelle et toute bascule de l'autorité de débit vers une passerelle ; les processus de la
passerelle refusent de démarrer en production ; la demande de bascule vers une passerelle est refusée par l'API ; le
contrat marque V2 les opérations de la passerelle ; la CI ne lance plus les preuves de bout en bout de la passerelle ;
`sync_protocol.md` et `SPECIFICATION.md` décrivent la V1 sans passerelle. La recharge en espèces hors ligne est déjà
refusée depuis la mission 7 (décision du porteur du 30/10/2026) : la mission le fige par la documentation et marque le
réglage obsolète.

### Décisions du porteur (01/12/2026)

| # | Décision |
|---|---|
| S1 | Désactivation à tous les niveaux : base, API, processus (renforcement). |
| S2 | Recharge en espèces hors ligne retirée dès la mission A. Constat du plan : déjà refusée en base (`offline_policy_cash_topup_off`, CL047) et dans les lots (`OFFLINE_NOT_ALLOWED`, `offline-operation.processor.ts`). |
| S3 | Job CI `gateway-e2e` retiré ; tests gardés, lançables à la main. |
| D1 | **Garde réversible pour les tests seulement** : refus absolu en production ; hors production, un interrupteur que seul le propriétaire de la base peut ouvrir permet de lancer les tests de la passerelle à la main. Écart de sécurité soumis et accepté (règle du 13/10/2026) : point ouvert, ADR-308, test de borne. |
| D3 | Nouveau code `GATEWAY_V2_ONLY` (422) au contrat, sur `requestDebitAuthorityChange` (ajout signalé et accepté). |
| D5 | `cash_topup_offline` **gardé** au contrat (champ obligatoire des réponses, absent de la liste des retraits d'ADR-307), toujours faux, marqué `deprecated`. FR-007 de la spec amendé en conséquence. |

## Technical Context

**Language/Version**: TypeScript 5.x sur Node.js 22 (API NestJS, passerelle NestJS) ; PostgreSQL 17 (migrations SQL, pgTAP)
**Primary Dependencies**: existantes seulement (NestJS, `pg`, pgTAP) ; aucune dépendance ajoutée
**Storage**: PostgreSQL 17 : nouvelle migration `0103` (premier numéro libre sur `main`)
**Testing**: pgTAP (`packages/ledger-sql/tests`), Jest de l'API (`apps/api/test`), garde de stabilité du contrat (`tools/contract-stability`), Jest de la passerelle lancé à la main
**Target Platform**: serveurs Linux (processus de l'API), mini-PC de site pour la passerelle (V2)
**Project Type**: monorepo (API, passerelle, contrat, base)
**Performance Goals**: sans objet ; NFR-003 : la CI ne s'allonge pas (job de 12 min retiré)
**Constraints**: aucun objet de la passerelle supprimé (C-001) ; migrations nouvelles seulement, `.sql` générés intouchés (C-002) ; contrat stable hors marquage V2, `GATEWAY_V2_ONLY` et `deprecated` (C-003)
**Scale/Scope**: 1 migration, 2 processus gardés, 1 opération refusée, 6 opérations marquées V2, 1 job CI, 3 documents normatifs

### Supply chain (DIRECTIVE_051)

Aucune dépendance ajoutée, retirée ni mise à jour : contrôle sans objet. Aucune passe adversariale requise.

## Charter Check

Charter absent (`.kittify/charter/charter.yaml`) : section sautée. Règles de `CLAUDE.md` appliquées : écart D1 soumis
avant d'être codé (règle 1) ; refus de démarrer en production prouvé par test (règle 2) ; D1 consigné par point
ouvert, ADR, test de borne et report (règle 3) ; fichiers à faire relire listés (règle 4).

## Project Structure

### Documentation (this mission)

```
kitty-specs/passerelle-v2-01M8S54V/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database-guard.md
│   └── api-changes.md
└── tasks.md            (par /spec-kitty.tasks)
```

### Source Code (repository root)

```
packages/ledger-sql/
├── migrations/0103_gateway_v2_guard.sql            (nouvelle)
├── post-roles.sql                                  (droits : aucun GRANT sur la table de l'interrupteur)
└── tests/tests_gateway_v2_guard.sql                (nouveau, pgTAP)
apps/api/
├── src/errors/sqlstate-map.ts                      (CL070 → 422 GATEWAY_V2_ONLY)
├── src/debit-authority/debit-authority.service.ts  (refus en amont de la bascule vers EDGE)
├── src/main.edge.ts, src/processes/edge.module.ts  (garde de démarrage)
└── test/                                           (garde, refus, démarrage, matrices transverses)
apps/gateway/src/processes/startup-guard.ts         (refus en production)
packages/contracts/openapi.yaml                     (x-release V2, GATEWAY_V2_ONLY, deprecated)
tools/contract-stability/contract-baseline.json     (ajouts admis, ADR-307 et ADR-308)
.github/workflows/ledger-tests.yml, .github/CI.md   (job gateway-e2e retiré)
apps/gateway/test/e2e/ci-workflow.spec.ts           (garde du workflow mise à jour)
docs/sync_protocol.md, docs/SPECIFICATION.md        (alignés)
docs/POINTS_OUVERTS.md, docs/DECISIONS_ADR.md       (OP de D1, ADR-308, OP-N100 à N113 reclassés, collision CL)
PROMPTS-A-ENVOYER.md, PRD.md                        (report)
```

## Complexity Tracking

| Écart | Pourquoi | Alternative écartée |
|---|---|---|
| Interrupteur de test (D1) | Garder les tests de la passerelle exécutables avant la V2 | Refus absolu partout : tests morts, V2 repartant d'un code non vérifié |

## Implementation Concern Map

### IC-01 — Garde en base

- Nouvelle table `gateway_v2_switch` (une ligne par prestataire, booléen `enabled`, absence = fermé ; amendement du
  02/12/2026), propriété du propriétaire de la base, **aucun droit de table** à un rôle applicatif ; fonctions
  `gateway_v2_enabled(operator)` et `gateway_v2_any_enabled()` SECURITY DEFINER, lecture seule.
- `register_edge_gateway`, `edge_grant_authority` et `edge_ack_handover` (seules enveloppes exécutables par un rôle
  applicatif sur ce chemin ; fonctions brutes du kit non gardées, appelées par la suite de référence) refusent par
  **CL070** quand l'interrupteur du prestataire est fermé. Remplacement par `CREATE OR REPLACE` dans
  la migration 0103 : corps d'origine repris à l'identique après la garde.
- pgTAP : refus fermé, acceptation ouvert, aucun rôle `cashless_*` ne peut écrire la table ni exécuter de fonction
  d'écriture, autorité toujours `CENTRAL` après refus, aucune ligne écrite (NFR-002).
- FR-001, FR-002, NFR-002, C-001, C-002.

### IC-02 — API : bascule refusée, code stable

- `CL070` → `422 GATEWAY_V2_ONLY` dans `sqlstate-map.ts` ; `requestDebitAuthorityChange` vers `EDGE` refusé sans
  demande d'approbation (refus en amont dans le service, la garde en base restant la défense de dernier rang).
- Reprise forcée vers le central et `getDebitAuthority` inchangées.
- Matrices transverses à jour dans le même lot (codes d'erreur, contrat).
- FR-002, FR-003, NFR-002.

### IC-03 — Démarrage des processus

- `main.edge.ts` (processus central `edge`) : refus en configuration de production, et hors production tant
  qu'aucun interrupteur n'est ouvert (`gateway_v2_any_enabled()`), avant d'ouvrir un port.
- `apps/gateway` : refus en configuration de production par la garde de démarrage existante (`startup-guard.ts`).
- Tests : `production-guard`/`processes` de l'API et garde de démarrage de la passerelle.
- FR-005, C-004.

### IC-04 — Contrat

- `x-release: V2` sur `requestDebitAuthorityChange` (partie `EDGE`, documentée), `getCurrentEdgeHandover`,
  `ackEdgeHandover`, `releaseEdgeHandover`, `getEdgeReplicationFeed`, `submitEdgeSyncBatch` ; réponse `422
  GATEWAY_V2_ONLY` ajoutée à `requestDebitAuthorityChange` ; `cash_topup_offline` marqué `deprecated`.
- `contract-baseline.json` : ajouts admis avec la décision (ADR-307, ADR-308) ; types générés régénérés.
- FR-004, FR-007, C-003.

### IC-05 — CI

- Retrait du job `gateway-e2e` de `ledger-tests.yml` ; `ci-workflow.spec.ts` et `.github/CI.md` mis à jour ; commande
  manuelle documentée dans `quickstart.md`.
- FR-010, NFR-003.

### IC-06 — Documents normatifs et consignation

- `sync_protocol.md` : §5.4 (recharge en espèces hors ligne non permise), §7.5, §8, §9 marqué V2, cas 22 et 39.
- `SPECIFICATION.md` : report des passages de la SPEC 2.0 cible (§1.2, §1.3, §2.1, §2.3, §9 « V1 sans passerelle »,
  §9.7), sans le reste de la 2.0.
- `POINTS_OUVERTS.md` : OP de l'interrupteur (D1), OP-N100 à OP-N113 reclassés V2, collision des SQLSTATE CL065 à
  CL069 avec la SPEC 2.0 ; `DECISIONS_ADR.md` : ADR-308 ; `PROMPTS-A-ENVOYER.md` et `PRD.md`.
- FR-008, FR-009, FR-011, C-006.

## Lifecycle et invariants

- Invariant : en configuration de production, aucune passerelle n'est inscrite et l'autorité de débit de tout grand
  livre d'événement est `CENTRAL`.
- Hors production, l'interrupteur ne s'ouvre que par le propriétaire de la base ; fermé par défaut à chaque base neuve.
- Le hors ligne des stands (ventes, annulations) ne change pas (NFR-001).

## Fichiers à faire relire par une personne

`0103_gateway_v2_guard.sql` (garde et droits), ajouts de `post-roles.sql`, la garde de démarrage de `main.edge.ts`.

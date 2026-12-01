# Notes d'architecture : mission passerelle-v2-01M8S54V

> État : **plan finalisé le 01/12/2026, non implémenté**. Aucun conteneur nouveau ; aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Base** (PostgreSQL 17) : migration `0103_gateway_v2_guard.sql` ; table `gateway_v2_switch` (une ligne au plus, fermée par défaut, aucun `GRANT` à un rôle `cashless_*`), fonction `gateway_v2_enabled()` (SECURITY DEFINER, lecture seule) ; `register_edge_gateway` (0058) et `edge_grant_authority` (0059) remplacées par `CREATE OR REPLACE`, avec une garde `CL070` avant tout effet ; autres écritures de l'autorité vers `EDGE` inventoriées au lot.
- **API centrale** (NestJS) : `sqlstate-map.ts` (`CL070` vers `422 GATEWAY_V2_ONLY`), `debit-authority.service.ts` (refus en amont de la bascule vers `EDGE`), `main.edge.ts` et `processes/edge.module.ts` (refus de démarrer).
- **Passerelle** (`apps/gateway`) : `startup-guard.ts` refuse la production ; code et tests gardés.
- **Contrat** (`openapi.yaml`, `contract-baseline.json`) : `x-release: V2` sur six opérations, `GATEWAY_V2_ONLY` ajouté, `cash_topup_offline` marqué `deprecated`.
- **CI** : job `gateway-e2e` retiré de `ledger-tests.yml`.
- **Dépendances** : aucune.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| S1 : désactivation à tous les niveaux (base, API, processus) | Surface réduite, défense en profondeur | Garde en base seule |
| D1 : interrupteur de test en table sans droit, refus absolu en production | Garder les tests de la passerelle exécutables avant la V2 ; **écart de sécurité accepté** (règle du 13/10/2026) : le propriétaire de la base de production pourrait ouvrir la garde ; consigné par OP-N218 et ADR-308 | Refus absolu partout (tests morts) ; paramètre de session (réglable par tout rôle) |
| D3 : code `GATEWAY_V2_ONLY` (422) | Réessayer ne sert à rien ; sens distinct de `SERVICE_UNAVAILABLE` | `SERVICE_UNAVAILABLE`, `DEVICE_MODE_NOT_ALLOWED` |
| D5 : `cash_topup_offline` gardé, toujours faux, `deprecated` | Champ obligatoire des réponses, absent des retraits d'ADR-307 | Retrait du champ |
| S3 : job `gateway-e2e` retiré, tests gardés | Latences instables, V2 | Garder le job |
| SQLSTATE `CL070` | CL065 à CL069 pris sur `main` ; collision avec la SPEC 2.0 cible à régler par les missions B à H (OP-N219) | Réutiliser un code existant |

Écart de sécurité : D1 (soumis et accepté avant d'être codé). Fichiers à faire relire par une personne : `0103_gateway_v2_guard.sql`, ajouts de `post-roles.sql`, garde de démarrage de `main.edge.ts`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et ligne de détail de la mission.

## Nécessaire pour cette mission ? Oui : six décisions dont un écart de sécurité accepté et un ajout au contrat (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan : composants, décisions, écart D1 et fichiers à relire listés ; l'inventaire des autres chemins d'octroi de l'autorité (R-02) sera recalé à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.

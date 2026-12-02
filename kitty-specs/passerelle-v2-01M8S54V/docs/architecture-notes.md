# Notes d'architecture : mission passerelle-v2-01M8S54V

> État : **implémentée, revue terminée (6 lots approuvés le 02/12/2026), acceptation et consolidation à venir ; non mergée**. Recalée sur le code de la lane `f` à la review. Aucun conteneur nouveau ; aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Base** (PostgreSQL 17) : migration `0103_gateway_v2_guard.sql` ; table `gateway_v2_switch` **par prestataire** (clé `party(id)`, `enabled`, `changed_at` ; absence de ligne = fermé ; aucun droit à un rôle `cashless_*`, `post-roles.sql` §17) ; fonctions `gateway_v2_enabled(uuid)` (EXECUTE `cashless_app`) et `gateway_v2_any_enabled()` (EXECUTE `cashless_edge`), `SECURITY DEFINER`, lecture seule ; `register_edge_gateway`, `edge_grant_authority` et `edge_ack_handover` remplacées par `CREATE OR REPLACE` (même signature, mêmes droits) avec une garde `CL070` ; **déclencheur `ledger_insert_central_only`** (BEFORE INSERT ON `ledger`, refus `CL070` d'un grand livre sous autorité `EDGE` ou nommant une passerelle). Non gardées volontairement : `grant_edge_authority`, `set_debit_authority`, `ack_edge_handover` (fonctions brutes du kit, sans droit applicatif).
- **API centrale** (NestJS) : `sqlstate-map.ts` (`CL070` vers `422 GATEWAY_V2_ONLY`) ; `debit-authority.service.ts` (refus en amont de la bascule vers `EDGE`, après le contrôle du rôle et avant tout effet, par lecture de `gateway_v2_enabled`) ; garde de démarrage du processus `edge` dans `serve` (`processes/bootstrap.ts`, `edge/gateway-v2-startup.ts`) : refus sans connexion en production, hors production refus tant qu'aucun interrupteur n'est ouvert.
- **Passerelle** (`apps/gateway`) : `startup-guard.ts`, règle `GATEWAY_V2` toujours refusée en production, pour `request`, `enroll`, `migrate` comme pour le démarrage ; code et tests gardés.
- **Contrat** (`openapi.yaml`, `contract-baseline.json`, types régénérés) : `x-release: V2` sur cinq opérations `/edge/*`, `422 GATEWAY_V2_ONLY` sur `requestDebitAuthorityChange`, `cash_topup_offline` marqué `deprecated`.
- **CI** : job `gateway-e2e` retiré de `ledger-tests.yml`, avec le scan Trivy de l'image de la passerelle ; la garde du workflow est déplacée dans `apps/gateway/test/startup/`.
- **Dépendances** : aucune.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| S1 : désactivation à tous les niveaux (base, API, processus) | Surface réduite, défense en profondeur | Garde en base seule |
| D1 : interrupteur de test en table sans droit (par prestataire depuis l'amendement du 02/12/2026), refus absolu en production | Garder les tests de la passerelle exécutables avant la V2 ; **écart de sécurité accepté** (règle du 13/10/2026) : le propriétaire de la base de production pourrait ouvrir la garde ; consigné par OP-N218 et ADR-308 | Refus absolu partout (tests morts) ; paramètre de session (réglable par tout rôle) |
| D3 : code `GATEWAY_V2_ONLY` (422) | Réessayer ne sert à rien ; sens distinct de `SERVICE_UNAVAILABLE` | `SERVICE_UNAVAILABLE`, `DEVICE_MODE_NOT_ALLOWED` |
| D5 : `cash_topup_offline` gardé, toujours faux, `deprecated` | Champ obligatoire des réponses, absent des retraits d'ADR-307 | Retrait du champ |
| S3 : job `gateway-e2e` retiré, tests gardés | Latences instables, V2 | Garder le job |
| SQLSTATE `CL070` | CL065 à CL069 pris sur `main` ; collision avec la SPEC 2.0 cible à régler par les missions B à H (OP-N219) | Réutiliser un code existant |

Écart de sécurité : D1 (soumis et accepté avant d'être codé ; OP-N218, ADR-308). Fichiers à faire relire par une personne : `0103_gateway_v2_guard.sql` (dont le déclencheur sur `ledger`), ajouts de `post-roles.sql` §17, `edge/gateway-v2-startup.ts`.

## Écarts plan / implémentation relevés à la review

| Plan | Implémenté |
|---|---|
| Interrupteur global (une ligne au plus) | Un interrupteur **par prestataire** (amendement du porteur du 02/12/2026) ; `gateway_v2_enabled(uuid)` et `gateway_v2_any_enabled()` |
| Deux enveloppes gardées | **Trois** : `edge_ack_handover` en plus |
| Aucun déclencheur | **`ledger_insert_central_only`** sur `ledger` (cycle 2 de la relecture de WP01) |
| Garde de démarrage dans `main.edge.ts` | Dans `serve` (`processes/bootstrap.ts`, `edge/gateway-v2-startup.ts`) |
| Job `gateway-e2e` retiré | Idem, **et** scan Trivy de la passerelle retiré avec lui (décision du 02/12/2026) |
| OP-N218 et OP-N219 | **OP-N220 et OP-N221** s'y ajoutent ; OP-N100 à N113 reclassés V2 ; ADR-308 |
| Six opérations `x-release: V2` | Cinq opérations `/edge/*` en V2 ; la sixième (`requestDebitAuthorityChange`) reste active et ne porte que le `422` |

Inventaire des autres chemins d'octroi de l'autorité (R-02) : fait à la review ; l'insertion dans `ledger` était le chemin manquant, désormais fermé par le déclencheur.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et ligne de détail de la mission.

## Nécessaire pour cette mission ? Oui : six décisions dont un écart de sécurité accepté et un ajout au contrat, plus six écarts plan/implémentation (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui, recalé à la review (02/12/2026) : composants recalés sur le code, décisions, écart D1, écarts plan/implémentation et fichiers à relire listés ; inventaire R-02 clos (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.

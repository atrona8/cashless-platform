# Cas d'usage : mission passerelle-v2-01M8S54V

> État : **plan finalisé le 01/12/2026, non implémenté** (mission A de la refonte SPEC 2.0, ADR-307). Décisions du porteur du 01/12/2026 : S1 à S3, D1, D3, D5 (`plan.md`). Aucun cas d'usage nouveau pour un acteur : la mission **ferme** des chemins ; les cas ci-dessous sont des refus. Un seul diagramme `/illustre` pour la mission, dans `sequence.md` (le refus de la bascule) ; pas de diagramme de cas d'usage séparé, les six cas tiennent dans le tableau.

## Cas d'usage propres à cette mission

| Cas d'usage | Acteur | Règle | Opération concernée |
|---|---|---|---|
| Tenter d'inscrire une passerelle | Exploitant | Refusé par la base (SQLSTATE `CL070`, `422 GATEWAY_V2_ONLY` côté API), quel que soit le rôle ; rien n'est écrit ; l'autorité de l'événement reste `CENTRAL` (FR-001, FR-002) | `register_edge_gateway` (base) |
| Demander une bascule d'autorité vers une passerelle | Exploitant | Refusée par le service avant toute demande d'approbation ; `422 GATEWAY_V2_ONLY` (FR-003, D3) ; la reprise forcée vers le central reste permise | `requestDebitAuthorityChange` |
| Appeler une opération de la passerelle | Client (passerelle, V2) | Remise courante, accusé, rendu, flux de réplication, lot de la passerelle : marquées V2 au contrat, processus `edge` non démarré en V1 (FR-003, FR-004) | cinq opérations `Edge*` |
| Démarrer le processus de la passerelle ou `edge` | Exploitant | Refus en configuration de production, avant d'ouvrir un port, avec un message qui nomme le report en V2 ; hors production, le processus `edge` ne démarre que si l'interrupteur est ouvert (FR-005) | `main.edge.ts`, `apps/gateway` |
| Lancer à la main les tests de la passerelle | Développeur | Hors production, le propriétaire de la base ouvre l'interrupteur `gateway_v2_switch` ; refermé ensuite (D1, ADR-308) ; la CI ne les lance plus (FR-010) | commande du `quickstart.md` |
| Transmettre une recharge en espèces hors ligne | Terminal | Déjà refusée depuis la mission 7 (`OFFLINE_NOT_ALLOWED`, contrainte `offline_policy_cash_topup_off`) ; la mission le fige par la documentation et marque `cash_topup_offline` obsolète au contrat (FR-006, FR-007, D5) ; les ventes et annulations du même lot restent traitées (NFR-001) | `submitDeviceBatch` (existante) |

Hors périmètre : remboursements, espèces à rendre et casse (mission B), guichet et moyen « Autre » (mission C), droits du personnel (mission E) ; le hors ligne des stands (ventes, annulations) ne change pas.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Passerelle locale de site » (passe de « fonction de la V1 » à « reportée en V2, gardée ») et domaine « Hors ligne : snapshots et lots » (recharge en espèces hors ligne non permise) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : le fichier consigne six refus qui changent ce qu'un exploitant, un client et un terminal peuvent faire en V1 (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan : acteurs exploitant, client, développeur et terminal, six cas, hors périmètre listé ; pas de diagramme de cas d'usage, le seul flux représentable est dans `sequence.md` (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.

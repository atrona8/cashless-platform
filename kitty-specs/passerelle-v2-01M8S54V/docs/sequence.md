# Séquences : mission passerelle-v2-01M8S54V

> État : **plan finalisé le 01/12/2026, non implémenté**. Diagramme `/illustre`, police sans empattement, rendu relu en image le 01/12/2026, source et générateur dans [`diagrams/`](diagrams/) (`generate.py`).

## Flux internes propres à cette mission

### Bascule vers une passerelle : refusée en V1

![Bascule vers une passerelle refusée](diagrams/sequence-bascule-refusee.png)

Sources : [`sequence-bascule-refusee.excalidraw`](diagrams/sequence-bascule-refusee.excalidraw), [`sequence-bascule-refusee.svg`](diagrams/sequence-bascule-refusee.svg).

Un client demande une bascule vers une passerelle : le service de l'API la refuse avant toute demande d'approbation (`422 GATEWAY_V2_ONLY`). Si une inscription ou un octroi d'autorité arrive par un autre chemin, la base le refuse (`CL070`, rien n'est écrit, l'autorité reste `CENTRAL`) et l'API traduit en `422 GATEWAY_V2_ONLY`.

Restent en texte :
- **Démarrage** : `main.edge.ts` et `apps/gateway` refusent de démarrer en production, avant d'ouvrir un port.
- **Lot de terminal** : une recharge en espèces hors ligne est refusée (`OFFLINE_NOT_ALLOWED`), les ventes et annulations du lot sont traitées.
- **Tests manuels** : le propriétaire de la base ouvre l'interrupteur hors production, lance les tests, le referme.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Bascule vers la passerelle et retour » (passe en V2, non joué en V1) et « Vente hors ligne puis synchronisation ».

## Nécessaire pour cette mission ? Oui : un refus à deux niveaux (service, puis base) change la réponse faite au client (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan : refus de la bascule dessiné, démarrage, lot et tests manuels en texte (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.

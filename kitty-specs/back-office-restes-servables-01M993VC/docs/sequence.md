# Séquences : mission back-office-restes-servables-01M993VC

> État : **plan finalisé (07/12/2026)**. Diagramme `/illustre` relu en image.

## Ventes : filtrer par point de vente, puis exporter

![Ventes : filtre et export](diagrams/sequence-ventes-filtre-export.png)

Sources : [`sequence-ventes-filtre-export.excalidraw`](diagrams/sequence-ventes-filtre-export.excalidraw), [`.svg`](diagrams/sequence-ventes-filtre-export.svg).

Les autres écrans (vue d'ensemble, chiffres clés, contexte d'une demande) suivent la même forme : lectures déjà relayées,
par pages de 50, sans écriture.

## Lien avec la synthèse globale
`docs/05-sequence-diagrams.md` : aucun flux nouveau entre composants (relais et API inchangés) ; non modifié.

## Nécessaire pour cette mission ? Oui — un flux représente le seul échange nouveau côté écran (filtre puis export).
## Complet ? Oui pour le plan.
## Validé par : agent (autonomie du porteur du 07/12/2026), à confirmer par le porteur

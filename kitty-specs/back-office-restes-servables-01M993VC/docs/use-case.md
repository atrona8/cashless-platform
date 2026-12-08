# Cas d'usage : mission back-office-restes-servables-01M993VC

> État : **plan finalisé (07/12/2026)**, mission 14g, autonomie accordée par le porteur. Aucune Decision Moment.
> Diagramme `/illustre` généré le 07/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image.

## Cas d'usage propres à cette mission

![Cas d'usage des restes servables du back-office](diagrams/usecase-back-office-restes-servables.png)

Sources : [`usecase-back-office-restes-servables.excalidraw`](diagrams/usecase-back-office-restes-servables.excalidraw), [`.svg`](diagrams/usecase-back-office-restes-servables.svg).

| Cas d'usage | Acteurs | Règle | Opérations (toutes au contrat, déjà au relais) |
|---|---|---|---|
| Filtrer et exporter les ventes (MCH-02) | organisateur, prestataire, superviseur | filtre par point de vente pour tous ; par vendeur si le rôle liste les vendeurs ; export des seules lignes chargées, plafond 500, sans donnée de festivalier ni de paiement | `listEventSales`, `listParticipations`, `listPointsOfSale`, `listVendors` |
| Lire le détail d'une vente (MCH-03) | mêmes rôles | vendeur « Nom · id » si le rôle peut le lire, sinon identifiant seul | `getSale`, `listVendors` |
| Suivre la vue d'ensemble (ORG-03) | organisateur | graphique par heure (fuseau de l'événement, plafond affiché) ; carte « À traiter » (anomalies ouvertes, conditions manquantes) | `listEventSales`, `listAnomalies`, `getEventStatusConditions` |
| Lire les chiffres clés (ORG-01, ORG-15) | organisateur, prestataire | comptés par l'API (filtres de statut), minimum affiché au-delà de 500 ; étape suivante par événement affiché | `listEvents`, `listAnomalies`, `getEventStatusConditions` |
| Voir le contexte d'une demande (COM-05) | seconde personne | conditions de la demande et « ce qui se passera » avant les boutons ; texte générique si l'action n'en a pas | `getApprovalRequest` |

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaine « Piloter l'événement depuis le back-office » (complément, aucun
cas d'usage nouveau au niveau global).

## Nécessaire pour cette mission ? Oui — la mission complète des cas d'usage visibles par l'organisateur.
## Complet ? Oui pour le plan ; à recaler sur l'implémentation après la revue.
## Validé par : agent (autonomie du porteur du 07/12/2026), à confirmer par le porteur

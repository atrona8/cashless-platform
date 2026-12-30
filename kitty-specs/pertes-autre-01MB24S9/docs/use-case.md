# Cas d'usage — mission pertes-autre-01MB24S9

## Cas d'usage propres à cette mission

![Cas d'usage](diagrams/use-case.png)

Sources : [`use-case.excalidraw`](diagrams/use-case.excalidraw), [`use-case.svg`](diagrams/use-case.svg).

- **Voir les écarts** : pour chaque achat « Autre » sans argent reçu, l'écran dit quelle perte est possible, ou pourquoi aucune ne l'est.
- **Perte groupée** : une demande pour tous les achats restants d'une caisse et d'un moyen ; montant calculé par le serveur.
- **Annuler une perte** : quand l'argent arrive, la perte entière s'annule et l'achat payé se rapproche.
- **Approuver** : toujours une autre personne que celle qui a demandé.

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaine « Argent réel : PSP, caisses, rapprochements, versements »

## Nécessaire pour cette mission ? Oui : deux gestes nouveaux au back-office.
## Complet ? Oui, relu après le code, sans changement.
## Validé par : en attente du porteur

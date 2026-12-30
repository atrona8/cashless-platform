# Séquence — mission pertes-autre-01MB24S9

## Perte groupée, puis annulation

![Perte groupée puis annulation](diagrams/sequence.png)

Sources : [`sequence.excalidraw`](diagrams/sequence.excalidraw), [`sequence.svg`](diagrams/sequence.svg).

Les étapes 4 et 5 forment une seule transaction, l'étape 9 aussi. Un achat rapproché entre la demande et l'approbation fait échouer la demande, sans rien écrire.

## Flux transverses auxquels cette mission participe
Voir `docs/05-sequence-diagrams.md` : « Clôture d'un événement (§12.1) » (l'annulation n'est plus admise au règlement).

## Nécessaire pour cette mission ? Oui.
## Complet ? Oui, relu après le code, sans changement. Les refus ne sont pas dessinés.
## Validé par : en attente du porteur

# Séquences : mission modele-unique-01MAMQCC

> État : **planifiée**, rien n'est codé (24/12/2026). Diagramme `/illustre`, police sans empattement, produit par `diagrams/generate.py` et relu en image.

## Virement d'un PSP vers la banque

![Virement PSP vers la banque](diagrams/sequence-virement-psp.png)

Sources : [`sequence-virement-psp.excalidraw`](diagrams/sequence-virement-psp.excalidraw), [`sequence-virement-psp.svg`](diagrams/sequence-virement-psp.svg).

Un administrateur de la plateforme demande l'enregistrement du virement : la demande attend, rien n'est écrit au grand livre. S'il tente de l'approuver lui-même, il reçoit un `409`. Un second administrateur l'approuve : la base vérifie la référence, le solde du PSP et le statut de l'événement, puis passe l'argent du compte du PSP à la banque (`PSP_SETTLEMENT`). En cas de refus à cette étape, la demande est `FAILED` et aucun solde ne change.

L'événement reste en rapprochement tant que le PSP n'a pas viré : le virement n'est admis qu'en `LIVE` et `RECONCILING` (ADR-309).

## Flux transverses auxquels cette mission participe

Voir `docs/05-sequence-diagrams.md` : « Clôture d'un événement (§12.1) » et le versement unique de la mission RS.

## Nécessaire pour cette mission ? Oui : un échange nouveau à deux personnes.
## Complet ? Oui pour le plan (proposition de l'Agent le 24/12/2026, en attente de confirmation du porteur).
## Validé par : en attente du porteur

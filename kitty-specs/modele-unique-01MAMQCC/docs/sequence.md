# Séquences : mission modele-unique-01MAMQCC

> État : **codée, relue** (16 lots approuvés le 26/12/2026 ; acceptée et consolidée le même jour, squash `32a1fdfd7` ; fusionnée dans `main` par la PR #87, `5dd92410b`). Diagramme `/illustre`, police sans empattement, produit par `diagrams/generate.py` et relu en image.

## Virement d'un PSP vers la banque

![Virement PSP vers la banque](diagrams/sequence-virement-psp.png)

Sources : [`sequence-virement-psp.excalidraw`](diagrams/sequence-virement-psp.excalidraw), [`sequence-virement-psp.svg`](diagrams/sequence-virement-psp.svg).

Un administrateur de la plateforme demande l'enregistrement du virement : la demande attend, rien n'est écrit au grand livre. S'il tente de l'approuver lui-même, il reçoit un `403` et la demande reste en attente. Les deux se sont reconnectés depuis moins de 300 s (`401 REAUTH_REQUIRED` sinon). Un second administrateur l'approuve : l'API vérifie le statut de l'événement, la base la demande, les deux rôles, la référence et le solde du PSP, puis passe l'argent du compte du PSP à la banque (`PSP_SETTLEMENT`). En cas de refus à cette étape, la demande est `FAILED` et aucun solde ne change.

L'événement reste en rapprochement tant que le PSP n'a pas viré : le virement n'est admis qu'en `LIVE` et `RECONCILING` (ADR-309).

## Flux transverses auxquels cette mission participe

Voir `docs/05-sequence-diagrams.md` : « Clôture d'un événement (§12.1) » et le versement unique de la mission RS.

## Nécessaire pour cette mission ? Oui : un échange nouveau à deux personnes.
## Complet ? Oui, recalé à la revue du 26/12/2026 (proposition de l'Agent, en attente de confirmation du porteur ; le plan avait été confirmé le 24/12/2026).
## Validé par : le porteur le 24/12/2026

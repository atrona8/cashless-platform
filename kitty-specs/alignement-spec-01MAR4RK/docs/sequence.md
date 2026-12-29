# Séquences : mission alignement-spec-01MAR4RK

> État : 🔍 **relecture terminée, pas encore fusionnée** (29/12/2026). Diagrammes `/illustre`, produits par
> `diagrams/generate.py` et relus en image.

## Résolution d'une anomalie

![Résolution d'une anomalie](diagrams/sequence-resolution-anomalie.png)

Sources : [`sequence-resolution-anomalie.excalidraw`](diagrams/sequence-resolution-anomalie.excalidraw), [`sequence-resolution-anomalie.svg`](diagrams/sequence-resolution-anomalie.svg).

Un administrateur du prestataire demande la résolution avec un motif. La base calcule le montant et les parties ; rien
n'est écrit au grand livre. S'il tente d'approuver sa propre demande, il reçoit un `403` et la demande reste en attente.
Un second administrateur l'approuve : le plan est relu sous verrou. S'il a changé depuis la demande, ou si un contrôle
échoue, rien n'est écrit. Sinon la base écrit une seule fois et ferme l'anomalie (pour une perte laissée au commerçant,
l'anomalie est close sans écriture). Après le versement unique, une vente tardive ou une indemnisation reçoit aussi une
compensation à somme nulle (ADR-444), sauf s'il reste un droit à verser au prestataire.

## Premier crédit payé : frais d'activation et caution

![Premier crédit payé](diagrams/sequence-premier-credit.png)

Sources : [`sequence-premier-credit.excalidraw`](diagrams/sequence-premier-credit.excalidraw), [`sequence-premier-credit.svg`](diagrams/sequence-premier-credit.svg).

Au guichet, le minimum est vérifié avant toute écriture. Par PSP, un montant trop faible est refusé avant l'appel au
prestataire de paiement ; s'il est déjà encaissé (règle changée entre-temps), rien n'est crédité et une anomalie porte le
montant à rendre (OP-N416). Si le portefeuille est déjà chargé au rattachement du bracelet et que le solde payé couvre
les deux, ils sont pris à ce moment. Un crédit PSP confirmé après la fin des ventes est crédité en entier, sans frais.

## Flux transverses auxquels cette mission participe

Voir `docs/05-sequence-diagrams.md` : « Clôture d'un événement (§12.1) », qu'une anomalie non résolue bloque, et
« Recharge mobile money », qui peut désormais refuser un montant trop faible.

## Nécessaire pour cette mission ? Oui : deux échanges nouveaux (résolution à deux, premier crédit).
## Complet ? Oui pour ces deux flux. Les flux SMS d'essai, coupure et destruction des clés ne sont pas dessinés.
## Validé par : en attente

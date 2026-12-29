# Séquence — mission annulation-recharge-especes-01MB1AQJ

## Corriger une recharge en espèces, à deux personnes

![Correction d'une recharge](diagrams/sequence.png)

Sources : [`sequence.excalidraw`](diagrams/sequence.excalidraw), [`sequence.svg`](diagrams/sequence.svg).

Les étapes 5 et 6 forment une seule transaction : inverse exact, bonne recharge, preuve, consommation du jeton, notification et
message en file. Un refus n'écrit rien d'autre que sa trace d'audit. L'envoi (étape 9) se fait après, par un travailleur : son échec ne touche pas l'argent.
Une réponse perdue se rejoue avec la même clé.

## Flux transverses auxquels cette mission participe
Voir `docs/05-sequence-diagrams.md` : « Clôture d'un événement (§12.1) » (frais du partenaire sans les recharges annulées).

## Nécessaire pour cette mission ? Oui.
## Complet ? Oui. L'essai puis la relance d'un envoi ne sont pas dessinés.
## Validé par : en attente du porteur

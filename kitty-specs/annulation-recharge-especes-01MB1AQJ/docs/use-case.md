# Cas d'usage — mission annulation-recharge-especes-01MB1AQJ

## Cas d'usage propres à cette mission

![Cas d'usage](diagrams/use-case.png)

Sources : [`use-case.excalidraw`](diagrams/use-case.excalidraw), [`use-case.svg`](diagrams/use-case.svg).

- **Corriger** : le caissier remplace un montant trop grand par le bon. S'il manque de l'argent, il fait une seconde recharge.
- **Annuler** : la recharge disparaît en entier, si le solde payé la couvre.
- **Valider** : un superviseur, autre que le caissier, saisit son code. Sa validation vaut pour cette demande seulement.
- **Lire la liste** : superviseur et administrateur de l'organisateur, par caissier et par superviseur.
- **Être prévenu** : liste de l'application dans tous les cas, plus WhatsApp ou SMS ; alerte du téléphone éteinte sans clés.

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaine « Argent réel : PSP, caisses, rapprochements, versements »

## Nécessaire pour cette mission ? Oui : trois acteurs et un geste nouveau au guichet.
## Complet ? Oui.
## Validé par : en attente du porteur

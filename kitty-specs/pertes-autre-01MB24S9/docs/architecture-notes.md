# Notes d'architecture — mission pertes-autre-01MB24S9

## Ce que la mission ajoute (prévu)
- **Base** : migration `0168`, deux tables de preuve (`other_payment_group_loss`, `other_payment_loss_cancellation`) que l'application lit sans
  pouvoir les écrire ; un verrou par caisse partagé entre pertes, annulations et rapprochements.
- **API** : deux demandes et une liste dans `other-payments`, trois champs facultatifs dans la liste des écarts.
- **Back-office** : écran des écarts complété, deux actions d'approbation.
- Aucun service, travailleur, rôle ni tiers nouveau.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, « Détail par mission »

## Nécessaire pour cette mission ? Oui : deux tables de preuve et un verrou.
## Complet ? Oui, au plan ; à recaler après le code.
## Validé par : en attente du porteur

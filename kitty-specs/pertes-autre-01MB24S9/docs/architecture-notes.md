# Notes d'architecture — mission pertes-autre-01MB24S9

## Ce que la mission ajoute
- **Base** : migration `0168`, deux tables de preuve (`other_payment_group_loss`, `other_payment_loss_cancellation`) que l'application lit sans
  pouvoir les écrire ; un verrou par caisse partagé entre pertes, annulations et rapprochements.
- **API** : deux demandes et une liste dans `other-payments`, trois champs facultatifs dans la liste des écarts.
- **Back-office** : écran des écarts complété, deux actions d'approbation.
- Aucun service, travailleur, rôle ni tiers nouveau.

## Écarts entre le plan et le code
- Nouvelle action d'audit `OTHER_PAYMENT_LOSS_REFUSED` : un refus de demande est tracé. Choix de l'agent, à confirmer.
- L'index unique d'une perte par achat est retiré (une perte groupée couvre plusieurs achats) ; la garde d'`other_payment` le remplace.
- Limite trouvée en jouant le parcours : un argent arrivé au-delà du total déclaré laisse au payeur la charge de la fermeture (OP-N471).
- Points ouverts : OP-N468, OP-N469, OP-N470 (sécurité, antérieur : la base ne relit pas la demande d'une perte simple), OP-N471.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, « Détail par mission »

## Nécessaire pour cette mission ? Oui : deux tables de preuve et un verrou.
## Complet ? Oui. Preuves : `docs/passation-PE/preuves.md`.
## Validé par : en attente du porteur

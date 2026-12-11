# Séquences : mission guichet-deux-detenteurs-01M9K9KD

> État : **planifiée** (plan finalisé le 11/12/2026, rien n'est codé). Diagramme `/illustre`, police sans empattement, généré le 11/12/2026 par `diagrams/generate.py` (bandeau « Plan, non implémenté ») et relu en image. Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Achat « Autre » : preuve, jeton du superviseur, fermeture par moyen

![Achat Autre et fermeture par moyen](diagrams/sequence-achat-autre-fermeture.png)

Sources : [`sequence-achat-autre-fermeture.excalidraw`](diagrams/sequence-achat-autre-fermeture.excalidraw), [`sequence-achat-autre-fermeture.svg`](diagrams/sequence-achat-autre-fermeture.svg).

Le caissier enregistre un achat Wave de 60 000 avec la photo du reçu. L'API exige la preuve au-delà de 10 000 et un jeton de superviseur au-delà de 50 000 (`403 APPROVAL_REQUIRED` sans jeton). Avec le jeton, une transaction écrit `A-AUTRE-WAVE` vers `C-CONVERSION` puis `C-CONVERSION` vers `L-WAL-P`, et la photo est stockée chiffrée. Au comptage, le caissier déclare les espèces et le total Wave sans voir le théorique ; le superviseur ferme : `CASH_CLOSE` arrête `A-CAISSE` et chaque `A-AUTRE-*` sur `A-TRANSIT`, l'écart de chaque moyen va au payeur des écarts de caisse. Le dépôt à deux solde la dette.

Restent en texte :
- **Rapprochement** : le détenteur fournit l'export du compte de réception ; l'import (unicité par compte, source et référence) et le rapprochement achat par achat sont ceux de la mission 9b ; `listOtherPaymentGaps` liste les achats sans ligne ; le rapprochement déclenche l'échéance d'effacement de la photo (+ 90 jours).
- **Perte confirmée** : demande d'approbation `OTHER_PAYMENT_LOSS` à deux personnes ; `ADJUSTMENT` au débit du payeur des écarts de caisse et au crédit de `A-TRANSIT` ; refus si l'achat est rapproché ou si la dette est déjà déposée.
- **Lecture de la photo** : `getOtherPaymentReceipt` réservée à `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`, `Cache-Control: no-store`, audit `RECEIPT_VIEWED` ; `410` si effacée.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Achat d'UV au guichet : conversion, dette du guichet, règlement refusé puis accepté » (mission J, le moyen « Autre » s'y ajoute) et « Clôture d'un événement (§12.1) » (condition `DESK_DEBT_OPEN` élargie aux comptes « Autre »).

## Nécessaire pour cette mission ? Oui : la preuve, le jeton et la fermeture par moyen ajoutent des échanges entre terminal, superviseur, API et base (proposition de l'Agent le 11/12/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (11/12/2026) : 1 diagramme `/illustre`, rapprochement, perte et lecture de la photo en texte ; à recaler à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 11/12/2026, en attente de confirmation du porteur.

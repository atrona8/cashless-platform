# Séquences : mission rattrapage-spec20-01MACG2E

> État : **codée, relue** (21 lots sur 21 approuvés le 22/12/2026 ; ni acceptée ni fusionnée). Deux diagrammes `/illustre`, police sans empattement, régénérés le 22/12/2026 sur le code livré par `diagrams/generate.py` et relus en image. Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Achat « Autre » : preuve, jeton du superviseur, fermeture par moyen (repris de la mission C)

![Achat Autre et fermeture par moyen](diagrams/sequence-achat-autre-fermeture.png)

Sources : [`sequence-achat-autre-fermeture.excalidraw`](diagrams/sequence-achat-autre-fermeture.excalidraw), [`sequence-achat-autre-fermeture.svg`](diagrams/sequence-achat-autre-fermeture.svg).

Le caissier enregistre un achat Wave de 60 000 avec la photo du reçu. L'API exige la preuve au-delà de 10 000 et un jeton de superviseur au-delà de 50 000 (`403 APPROVAL_REQUIRED` sans jeton). Avec le jeton, une transaction écrit `A-AUTRE-WAVE` vers `C-CONVERSION` puis `C-CONVERSION` vers `L-WAL-P`, et la photo, chiffrée par l'API, est rangée dans le stockage S3 privé (ADR-417 ; `503` sans écriture s'il est en panne). Au comptage, le caissier déclare les espèces et le total Wave sans voir le théorique ; le superviseur ferme (refus si une vente a suivi le comptage, ADR-421) : `CASH_CLOSE` arrête `A-CAISSE` et chaque `A-AUTRE-*` sur `A-TRANSIT`, l'écart de chaque moyen va au payeur des écarts de caisse. Le dépôt à deux solde la dette.

### Versement unique : préparé par le système, validé par la plateforme

![Versement unique](diagrams/sequence-versement-unique.png)

Sources : [`sequence-versement-unique.excalidraw`](diagrams/sequence-versement-unique.excalidraw), [`sequence-versement-unique.svg`](diagrams/sequence-versement-unique.svg).

À la date due (fin de l'événement plus délai du contrat, en jours ouvrés du pays moins les jours fermés du prestataire, jamais avant le règlement), le travail planifié prépare le versement avec le montant du justificatif, sans écriture au grand livre. Le prestataire le lit. Une personne de la plateforme peut le bloquer avec un motif, visible du prestataire, puis le débloquer et le valider : `PAYOUT_INITIATED`, montant relu et borné au justificatif (écart OP-N378, ADR-413). Le résultat (payé ou échec) est saisi par une personne ; la même personne ne peut pas le valider (409, ADR-397) ; une seconde le valide. Pour un versement au bénéficiaire `PLATFORM`, la ligne de redevance liée passe `PAID`.

Restent en texte :
- **Rapprochement, perte et photo (C)** : import du relevé (unicité par compte, source et référence), rapprochement achat par achat, `listOtherPaymentGaps` ; perte confirmée par une demande d'approbation `OTHER_PAYMENT_LOSS` à deux ; lecture de la photo réservée à `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`, `Cache-Control: no-store`, audit `RECEIPT_VIEWED`, `410` si effacée.
- **Casse confirmée (D)** : `releaseMedia` reçoit `confirmed_breakage` ; sous verrou, le serveur compare au solde payé réel ; différent : `409 BREAKAGE_MISMATCH`, rien d'écrit ; une caution de mode C n'est pas rendue.
- **Rappels de clôture (G)** : le travail `closing-reminders` envoie e-mail et notification à 1 h, 6 h, puis chaque jour depuis l'entrée dans l'état ; après trois rappels, alerte au prestataire et ligne `CLOSING_LATE` au tableau de bord ; arrêt au passage en `CLOSED`.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Achat d'UV au guichet : conversion, dette du guichet, règlement refusé puis accepté » (mission J, le moyen « Autre » s'y ajoute), « Clôture d'un événement (§12.1) » (dette « Autre » et rappels) et les flux de versement et de restitution de bracelet existants.

## Nécessaire pour cette mission ? Oui : la préparation par le système, la validation à deux temps et le jeton du superviseur ajoutent des échanges entre travail planifié, plateforme, prestataire, API et base (proposition de l'Agent le 21/12/2026, en attente de confirmation du porteur).
## Complet ? Oui : 2 diagrammes `/illustre`, rapprochement, casse et rappels en texte ; recalé à la revue du 22/12/2026 (proposition de l'Agent le 22/12/2026, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 21/12/2026, en attente de confirmation du porteur.

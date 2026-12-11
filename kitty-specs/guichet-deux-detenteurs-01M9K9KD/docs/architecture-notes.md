# Notes d'architecture : mission guichet-deux-detenteurs-01M9K9KD

> État : **planifiée** (plan finalisé le 11/12/2026, rien n'est codé). Aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (prévus)

- **Base** (PostgreSQL 17) : une migration `0123_desk_other_payment.sql` (type `TOPUP_OTHER`, comptes `A-AUTRE-*` créés à la demande par `ensure_other_payment_account`, tables `other_payment`, `receipt_photo`, `cash_session_other_count`, vues `desk_debt` et `issuance_coverage` étendues, `post_transaction` redéfini depuis 0107, codes `CL078` à `CL081`, `purge_receipt_photos()`). Aucun `.sql` généré modifié à la main.
- **API centrale** (NestJS) : `topups/desk` (remplace `topups/cash`), `cash-sessions` (comptage et fermeture par moyen), `receipts/` (coffre `receipt-vault.ts` sur le modèle d'`iban-vault.ts`, lecture auditée), `reconciliation/` (achats sans ligne), action d'approbation `OTHER_PAYMENT_LOSS`, deux seuils et deux plafonds dans le catalogue de réglages.
- **Processus de maintenance** : travail quotidien d'effacement des photos (patron `psp-event-purge.worker.ts`) ; aucun conteneur nouveau.
- **Contrat** : `createCashTopup` retiré (ADR-307), `createDeskTopup`, `listOtherPaymentGaps`, `getOtherPaymentReceipt` ajoutés, `countCashSession` et `closeCashSession` modifiés.
- **Back-office** : trois écrans touchés (`finance`, `cash-deposits`/`desk-debt`, configuration) en fr, en, es, it, pt.
- **Dépendances** : aucune.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Modèle `PLATFORM` seul : pas de `A-DETENTEUR-*`, de G9 ni de compensation (cadrage du 11/12/2026) | ADR-313 les remplace ; `LEGACY` inchangé | Les coder pour `LEGACY` |
| `TOPUP_OTHER` : écriture distincte passant par `C-CONVERSION` (R-02) | Espèces et « Autre » ne se mélangent pas sur `A-CAISSE` | Attribut sur `TOPUP_CASH` |
| Un compte « Autre » par moyen et par événement, créé à la demande (R-03) | Même patron qu'`A-CAISSE-<série>` | Création à l'ouverture du grand livre |
| Seuils réglés par l'organisateur sous un plafond du prestataire ; garde dans la route et dans la base (R-04) | Défense en profondeur ; modèle `cash_refund_single_max` | Prestataire seul ; contrôle dans l'API seulement |
| Jeton du superviseur : `X-Approval-Token` existant (R-05) | Usage unique, 5 min, lié au corps, valideur distinct | Nouvelle opération de jeton |
| **Photo chiffrée en base par l'API, clé dans la configuration (écart de sécurité accepté, OP-N324, ADR-352)** (R-06) | Le stockage objet du projet est en Object Lock (suppression impossible) ; KMS reporté à l'hébergement | S3 chiffré par KMS (nouveau service externe) |
| Déclaration par moyen au comptage (caissier) et non à la fermeture : plus strict que la réponse « contrat » (R-08) | Le caissier déclare, le superviseur ferme (ADR-132, ADR-286) | Déclaration à `closeCashSession` |
| Une seule transaction `CASH_CLOSE` multi-lignes (R-08) | Fermeture atomique, clé `cash-close:<session>` inchangée | Une écriture par moyen |
| Dépôt `CASH_DEPOSIT` non élargi en droits ; `desk_debt` et `DESK_DEBT_OPEN` comptent `A-AUTRE-*` (R-09) | Aucun droit nouveau | Élargir les rôles |
| Perte confirmée : action `OTHER_PAYMENT_LOSS` à deux (R-10) | Aucune perte écrite par une seule personne | Anomalie par achat |
| Changement en masse `createCashTopup` vers `createDeskTopup` selon `occurrence_map.yaml` (R-11) | 66 fichiers ; historique intouché | Renommage global aveugle |

## Écarts de sécurité ouverts à ce stade

OP-N324 (clé de la photo dans la configuration du processus, levée par la mission d'hébergement) et OP-N325 (photo d'un achat jamais rapproché, durée à fixer avec le juriste). Fichiers à faire relire par une personne : `0123_desk_other_payment.sql`, `receipt-vault.ts`, configuration de `RECEIPT_KEYRING`, action `OTHER_PAYMENT_LOSS`.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et tableau « Détail par mission ».

## Nécessaire pour cette mission ? Oui : un stockage chiffré nouveau, une migration sensible (`post_transaction`) et un écart de sécurité consigné (proposition de l'Agent le 11/12/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (11/12/2026) ; à recaler à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 11/12/2026, en attente de confirmation du porteur.

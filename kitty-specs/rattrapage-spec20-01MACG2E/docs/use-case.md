# Cas d'usage : mission rattrapage-spec20-01MACG2E

> État : **codée, relue** (21 lots sur 21 approuvés le 22/12/2026 ; ni acceptée ni fusionnée). Mission RS : restes des missions C, D, F et G de la SPEC 2.0, avec le code, avant le modèle d'argent unique (ADR-412), et règle R1 : la SPEC prime sur les tests, le schéma et le contrat (ADR-411). Elle reprend la mission C `guichet-deux-detenteurs-01M9K9KD` (aucun code écrit), close comme « regroupée dans RS ». Modèle `PLATFORM` seul. Écart de sécurité accepté pour les versements : ADR-413, OP-N378. Les cas sont des chaînes d'écritures et des règles entre les mêmes acteurs que les missions J et 14m : pas de diagramme de cas d'usage séparé ; deux diagrammes `/illustre` de séquence dans `sequence.md`.

## Cas d'usage propres à cette mission (livrés)

### A. Alignement sur la SPEC (ADR-411)

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Dresser l'inventaire des contradictions | Agent, porteur | Toute la SPEC passée contre les tests, le schéma réel et le contrat ; chaque règle classée : conforme, contradiction ou écart connu ; chaque ligne dit la règle, l'état du dépôt, la correction et l'effet sur la sécurité (FR-001, NFR-008) | `alignment-inventory.md` (aucun code) |
| Valider ligne par ligne, puis aligner | Porteur | Aucune ligne alignée sans sa décision ; chaque alignement passe par un test qui échoue d'abord, cité avec l'ADR de la règle et ADR-411 ; un alignement qui affaiblit la sécurité est soumis avant d'être codé (FR-002, FR-003, C-003) | tests, migrations, code |
| Garder les écarts connus | Porteur | Une règle « à coder » par une autre mission reste listée, non alignée (FR-004) | inventaire |

### C. Guichet « Autre » (repris de la mission C)

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Vendre des UV payées en espèces ou par un moyen « Autre » | Caissier (terminal du guichet) | Une seule opération ; session de caisse ouverte, en ligne seulement ; détail Wave, Orange Money, carte sur TPE, virement ou divers ; écriture `TOPUP_OTHER` (`A-AUTRE-<moyen>` vers `C-CONVERSION` vers `L-WAL-P`) ; plafonds sans découpage ; espèces inchangées (FR-101 à FR-106, FR-117) ; le plafond mensuel compte ces achats (ADR-423) | `createDeskTopup` (remplace `createCashTopup`) |
| Joindre une preuve au-delà du seuil | Caissier | Au-delà de 10 000 (réglable sous un plafond du prestataire) : photo du reçu ou quatre derniers caractères de la référence (FR-107) | `createDeskTopup`, garde de base `other_payment` (CL094) |
| Faire valider un gros achat par un superviseur | Caissier, superviseur de l'événement | Au-delà de 50 000 : jeton d'approbation à usage unique, lié au montant, valideur distinct du caissier (FR-108) | en-tête `X-Approval-Token` (CL095) |
| Protéger et effacer la photo du reçu | Organisateur, prestataire (lecture) | Photo chiffrée par l'API et rangée dans un stockage S3 privé (ADR-417), lisible par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` sous audit, effacée 90 jours après le rapprochement ; écart accepté OP-N324 (FR-109) | `getOtherPaymentReceipt`, `purge_receipt_photos()` |
| Déclarer chaque moyen au comptage et fermer | Caissier, superviseur | Total reçu par moyen déclaré à l'aveugle ; fermeture refusée si un moyen utilisé n'est pas déclaré (CL096) ; chaque total rejoint `A-TRANSIT`, écart imputé au payeur des écarts de caisse (FR-110, FR-111) | `countCashSession`, `closeCashSession`, `CASH_CLOSE` |
| Refuser un comptage périmé | Superviseur | Une vente après le dernier comptage fait refuser la fermeture : recompter (ADR-421) | `closeCashSession` (CL102) |
| Compter la caisse d'un terminal révoqué | Superviseur | Au back-office, sans voir l'attendu ; un autre superviseur ferme (ADR-422, OP-N385) | `countCashSession`, migration `0144` |
| Solder la dette du guichet, tout moyen confondu | Détenteur du guichet, plateforme | Dépôt validé à deux, droits inchangés ; dépôt supérieur à la dette refusé (FR-112) | `CASH_DEPOSIT`, `desk_debt`, `DESK_DEBT_OPEN` |
| Importer et rapprocher le relevé d'un compte « Autre » | Organisateur, prestataire | Ligne unique par compte, source et référence ; rapprochement achat par achat ; achats sans ligne listés (FR-113, FR-114) | `importAccountStatement`, `matchStatementLine`, `listOtherPaymentGaps` |
| Confirmer une perte à deux | Deux personnes | `OTHER_PAYMENT_LOSS` : débit du payeur des écarts, crédit `A-TRANSIT` ; refusée au-delà de la dette restante (FR-115) | demande d'approbation, `ADJUSTMENT` |
| Retirer l'ancienne opération des espèces | Équipes clientes (app terminal) | Retrait déclaré (ADR-307) ; note à l'équipe avant la fusion (FR-116) | contrat, `contract-baseline.json` |

### D. Caution et casse

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Confirmer la casse au guichet de retour | Caissier, festivalier | Le terminal renvoie le montant de casse affiché ; le serveur le compare au solde payé réel sous verrou et refuse sans rien écrire s'il diffère (FR-203, OP-N225 levé) | `releaseMedia` (`confirmed_breakage`, `409 BREAKAGE_MISMATCH`) |
| Rendre la caution en espèces seulement | Caissier | Jamais rendue pour une caution de mode C ; guichet de retour limité aux cautions et à la remise en stock `POOL` (FR-201, FR-204) | `release.service.ts` |
| Figer la caution à la publication | Organisateur | Montant et mode de la caution refusés au changement dès que l'événement a quitté `DRAFT` (FR-202) | garde de base (`0139`), `updateMediaBatch` |

### F. Versement unique (ADR-413)

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Préparer le versement à sa date | Système (processus de maintenance) | Fin de l'événement + délai du contrat, en jours ouvrés du pays moins les jours fermés du prestataire ; jamais avant le règlement ; montant du justificatif ; versement nul ou négatif non préparé (CL055) (FR-301, FR-302) | `ops_prepare_due_payouts` |
| Valider, bloquer, débloquer | `PLATFORM_ADMIN` | Une personne valide (écart OP-N378) ; blocage avec motif visible du prestataire ; montant relu et borné au justificatif (FR-303) | `validatePayout`, `blockPayout`, `unblockPayout` |
| Saisir puis valider le résultat | Deux `PLATFORM_ADMIN` | Payé ou échec saisi par une personne, validé par une autre (ADR-397) (FR-304) | `confirmPayout`, `validatePayoutResult` |
| Demander à deux la redevance et la casse légale | Prestataire (deux personnes) | Le système ne prépare que le versement du prestataire ; ces deux lignes restent demandées par un `OPERATOR_ADMIN` puis approuvées par une autre personne ; leur résultat est saisi et validé par la plateforme (ADR-418) | `requestPayoutBatch` |
| Refuser un résultat mal saisi | `PLATFORM_ADMIN` | Motif obligatoire ; rien au grand livre ; le versement reste `INITIATED` (ADR-418) | `rejectPayoutResult` |
| Exporter un lot de versements | Plateforme, prestataire selon le modèle | Connexion de moins de 5 minutes, sinon `401 REAUTH_REQUIRED` ; fichier complet (ADR-424) | `exportPayoutBatch` |
| Lire son versement et sa date | Prestataire | Lecture seule : état, date due, motif ; plus de préparation par lui (réduction de droits) | `listPayouts`, `getPayout` |
| Lire le justificatif | `PLATFORM_ADMIN` | Lecture par une fonction étroite, jamais par un droit de table (FR-305) ; OP-N237 **levé en partie seulement** : la créance d'une dette de guichet et la configuration PSP de la plateforme restent fermées | `getOperatorPayoutJustification` |
| Déclarer des jours fermés | Prestataire, plateforme | Jours fermés du prestataire ; retrait refusé si le jour est passé ou a servi à dater un versement (FR-306) | `addClosedDay`, `removeClosedDay` |
| Payer la redevance par un versement lié | Plateforme | La ligne de redevance ne passe `PAID` qu'avec un versement `PLATFORM` confirmé, même événement et même montant ; second paiement refusé | `confirmRoyaltyPayment` |
| Alerter un versement en attente | Plateforme | Alerte pour tout versement préparé depuis plus de 48 h sans résultat (FR-307) | `payout-overdue.worker.ts` |

### G. Rappels de clôture et enrôlement

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Rappeler la clôture | Organisateur | E-mail et notification du back-office à 1 h, 6 h, puis chaque jour, comptés depuis l'entrée dans l'état ; arrêt au passage en `CLOSED` (FR-401) | `ops_issue_closing_reminders` |
| Escalader au prestataire | Prestataire | Alerte après trois rappels sans action ; retards visibles au tableau de bord (FR-402) | `getOperatorDashboard` (`CLOSING_LATE`) |
| Changer un plafond hors ligne à deux | Prestataire (deux personnes) | Les quatre écritures passent par `OFFLINE_LIMITS_CHANGE`, et le back-office la montre (FR-403) | `offline-limits-action.ts` |
| Régler les essais d'enrôlement | Prestataire | Échecs par heure avant refus (6, de 3 à 20) et avant alerte (20, de 5 à 200) ; premier seuil livré de 3 à **10** et non 20 (ADR-425) (FR-404) | réglages du prestataire |

Hors périmètre : H (grand livre de l'app), I (serveur de l'app), applications mobiles, nouveaux changements du collaborateur, retrait de `LEGACY` (mission MU), levée d'OP-B3 (la production reste fermée).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Argent réel : PSP, caisses, rapprochements, versements » (achat « Autre », fermeture par moyen, rapprochement, perte confirmée, versement unique, jours fermés, redevance), « Clôture et règlement » (dette « Autre », rappels et escalade) et « Bracelets » (casse et caution) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : elle change ce que le caissier peut vendre, ce que le festivalier confirme, qui prépare et valide le versement et qui est rappelé à la clôture (proposition de l'Agent le 21/12/2026, en attente de confirmation du porteur).
## Complet ? Oui, recalé à la revue du 22/12/2026 ; décisions de la partie A dans `alignment-inventory.md` (proposition de l'Agent le 22/12/2026, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 21/12/2026, en attente de confirmation du porteur.

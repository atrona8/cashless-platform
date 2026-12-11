# Cas d'usage : mission guichet-deux-detenteurs-01M9K9KD

> État : **planifiée** (plan finalisé le 11/12/2026, commits `7e907f8ad`, `a63d995da`, `8d23e28f3`, `9f1d530fe` ; rien n'est codé). Mission C de la refonte SPEC 2.0, en modèle `PLATFORM` (ADR-313) : le cadrage du 11/12/2026 a retiré de la mission les comptes `A-DETENTEUR-*`, l'invariant G9 et la compensation. Décisions du plan : ADR-351 (moyen « Autre », seuils, jeton), ADR-352 (photo chiffrée en base, écart de sécurité accepté, OP-N324 ; OP-N325). Les cas ci-dessous sont des chaînes d'écritures entre les mêmes acteurs que la mission J : pas de diagramme de cas d'usage séparé ; un diagramme `/illustre` de séquence dans `sequence.md`.

## Cas d'usage propres à cette mission (prévus, non implémentés)

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Vendre des UV payées par un moyen « Autre » | Caissier (terminal du guichet) | Session de caisse ouverte, en ligne seulement ; détail du moyen Wave, Orange Money, carte sur TPE, virement ou divers ; une écriture `TOPUP_OTHER` (`A-AUTRE-<moyen>` vers `C-CONVERSION` vers `L-WAL-P`) ; plafonds du portefeuille sans découpage ; grand livre `LEGACY` refusé (FR-001 à FR-006, FR-017) | `createDeskTopup` (remplace `createCashTopup`) |
| Joindre une preuve au-delà du seuil | Caissier | Au-delà de 10 000 (réglable par l'organisateur sous un plafond du prestataire) : photo du reçu ou quatre derniers caractères de la référence ; seuil inclus (FR-007) | `createDeskTopup`, garde de base `other_payment` |
| Faire valider un gros achat par un superviseur | Caissier, superviseur de l'événement | Au-delà de 50 000 : jeton d'approbation à usage unique, lié au corps (montant), valideur distinct du caissier ; refus sans jeton (FR-008) | en-tête `X-Approval-Token` |
| Protéger et effacer la photo du reçu | Organisateur, prestataire (lecture) | Photo chiffrée en base (AES-256-GCM, `RECEIPT_KEYRING`), lisible par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` seulement, chaque lecture auditée, effacée 90 jours après le rapprochement ; clé dans la configuration (écart accepté OP-N324) (FR-009) | `getOtherPaymentReceipt`, `purge_receipt_photos()` |
| Déclarer chaque moyen au comptage et fermer | Caissier, superviseur | Comptage à l'aveugle avec le total reçu par moyen ; fermeture refusée si un moyen utilisé n'est pas déclaré ; chaque total rejoint `A-TRANSIT` (dette du guichet), écart imputé au payeur des écarts de caisse (FR-010, FR-011) | `countCashSession`, `closeCashSession`, `CASH_CLOSE` |
| Solder la dette du guichet, tout moyen confondu | Détenteur du guichet, plateforme | Dépôt validé à deux, droits inchangés ; dépôt supérieur à la dette refusé ; la dette « Autre » non fermée bloque `SETTLING` (FR-012) | `CASH_DEPOSIT`, `desk_debt`, `DESK_DEBT_OPEN` |
| Importer et rapprocher le relevé d'un compte « Autre » | Organisateur, prestataire | Import existant étendu ; une ligne rapprochée une seule fois ; achats sans ligne listés (FR-013, FR-014) | `importAccountStatement`, `matchStatementLine`, `listOtherPaymentGaps` |
| Confirmer une perte à deux | Deux personnes (organisateur ou prestataire) | `OTHER_PAYMENT_LOSS` : débit du payeur des écarts, crédit `A-TRANSIT`, montant au plus l'achat ; refusée si rapproché ou si la dette est déjà déposée (FR-015) | demande d'approbation, `ADJUSTMENT` |
| Retirer l'ancienne opération des espèces | Équipes clientes (app terminal) | Retrait déclaré dans la référence de stabilité (ADR-307) ; note à l'équipe avant la fusion ; espèces inchangées sous l'opération unique (FR-016, FR-017) | contrat, `contract-baseline.json` |

Hors périmètre : `A-DETENTEUR-*`, position par détenteur, G9, compensation (remplacés par ADR-313) ; écrans de l'app terminal ; levée d'OP-B3 (la production reste fermée).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Argent réel : PSP, caisses, rapprochements, versements » (achat « Autre », fermeture par moyen, rapprochement des relevés, perte confirmée) et « Clôture et règlement » (dette « Autre » dans `DESK_DEBT_OPEN`) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : neuf cas qui changent ce que le caissier peut vendre, ce qu'il doit déclarer et ce que le détenteur du guichet doit à la plateforme (proposition de l'Agent le 11/12/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (11/12/2026) ; sera recalé à la review sur le code réalisé (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 11/12/2026, en attente de confirmation du porteur.

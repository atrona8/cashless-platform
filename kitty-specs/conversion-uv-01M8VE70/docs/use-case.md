# Cas d'usage : mission conversion-uv-01M8VE70

> État : **plan finalisé (plan commité `08414a0c`, artefacts `081dfce4`, ADR-313 et OP-N236 dans `3b4f07b0`), rien n'est codé** (mission J de la refonte SPEC 2.0, ADR-313). Décisions du porteur du 02/12/2026 (S1 à S3, au specify) et du 03/12/2026 (P1 à P6, au plan). Les cas ci-dessous sont des chaînes d'écritures entre les mêmes acteurs (festivalier, caissier, détenteur du guichet, plateforme, organisateur) : pas de diagramme de cas d'usage séparé, ils tiennent dans le tableau. Un diagramme `/illustre` de séquence dans `sequence.md` (achat au guichet, dette, refus du règlement, dépôt).

## Cas d'usage propres à cette mission (prévus, non implémentés)

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Acheter des UV dans l'app par PSP | Festivalier, prestataire de paiement (webhook) | Le paiement arrive sur `A-PSP-*`, au nom de la plateforme ; à la confirmation, une seule transaction écrit la réception puis la conversion en UV (`C-CONVERSION` vers `L-WAL-P`, 1 UV = 1 FCFA) ; un webhook rejoué ne convertit qu'une fois (NFR-003) ; paiement non confirmé : aucune UV (FR-002, FR-003) | `TOPUP` (constructeur `topup.ts`) |
| Acheter des UV au guichet en espèces | Caissier (terminal du guichet) | Une transaction : `A-CAISSE-<série>` vers `C-CONVERSION` vers `L-WAL-P` ; le solde de la caisse, au nom du détenteur du guichet, **est** sa dette envers la plateforme ; annulation dans la fenêtre existante : conversion et dette s'annulent ensemble (FR-002, FR-004) | `TOPUP_CASH` |
| Fermer la caisse : dette arrêtée | Caissier | `CASH_CLOSE` déplace la dette de `A-CAISSE-<série>` vers `A-TRANSIT` ; l'écart de caisse suit le compté (règle existante) (FR-004) | `CASH_CLOSE` (inchangé) |
| Verser la dette du guichet à la plateforme | Détenteur du guichet, plateforme | `CASH_DEPOSIT` (`A-TRANSIT` vers `A-BANQUE`) vaut réception ; il n'émet jamais d'UV ; un dépôt supérieur à la dette est refusé par le solde non négatif de `A-TRANSIT` (FR-005) | `CASH_DEPOSIT` (inchangé) |
| Règlement refusé tant qu'une dette est ouverte | Organisateur, serveur de clôture | Passage vers `SETTLING` refusé si `A-TRANSIT` ou une `A-CAISSE-*` n'est pas soldé : `CL019`, condition nommée `DESK_DEBT_OPEN`, motif qui donne le montant dû ; événement sans guichet : aucune dette, règlement possible (FR-006) | `event_transition_conditions` |
| Passer une dette non versée en créance sur le prestataire | Deux personnes de la plateforme | Ouvert 15 jours après la fin de l'événement (réglage provisoire) ; demande à deux (`DESK_DEBT_WRITEOFF`), même personne interdite deux fois ; débit `L-OPE-PERTES`, crédit `A-TRANSIT` ; retenue sur le versement du prestataire (P3) | `DESK_DEBT_TO_OPERATOR` (nouveau) |
| Verser au prestataire en un seul versement | Plateforme | Un versement par événement réglé, bénéficiaire le prestataire ; justificatif par bénéficiaire et par droit soldé ; redevance de la plateforme à part ; calendrier et validation restent ceux d'aujourd'hui jusqu'à la mission F (FR-007, P5) | versement, vue `operator_payout_justification` |
| Lire la position, la dette et la couverture | Plateforme (lecture seule) | Position par devise sur tous les grands livres `PLATFORM` ; dette des guichets d'un événement ; couverture par événement et devise : UV en circulation = converti moins dépensé moins casse, anomalie si l'écart n'est pas nul (FR-008, FR-009, P4) | vues `platform_cash_position`, `desk_debt`, `issuance_coverage` ; trois lectures au contrat |
| Créer un événement sans choisir l'émetteur | Organisateur, prestataire | `funds_holder` désigne le détenteur du guichet ; `issuer` retiré du contrat (ADR-307) ; le grand livre est en `PLATFORM`, les anciens restent en `LEGACY` sans remise à zéro (P6) | création d'un événement |

Hors périmètre : moyen « Autre » au guichet (`TOPUP_OTHER`, mission C, même modèle de dette) ; calendrier, validation et blocage des versements (F) ; portefeuille de l'app (H) ; avis du juriste et compte cantonné (OP-B3, OP-N236) : la production reste fermée.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Argent réel : PSP, caisses, rapprochements, versements » (achat d'UV par PSP et au guichet, dette du guichet, versement unique) et « Clôture et règlement » (condition `DESK_DEBT_OPEN`) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : neuf cas qui changent qui détient l'argent, ce que le caissier et le détenteur du guichet doivent, et ce que le règlement exige (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (03/12/2026) : neuf cas, acteurs et hors périmètre listés, pas de diagramme de cas d'usage ; à recaler sur le code à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.

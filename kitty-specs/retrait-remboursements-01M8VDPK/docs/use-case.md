# Cas d'usage : mission retrait-remboursements-01M8VDPK

> État : **plan finalisé (plan commité `8426b9aa`, artefacts `1f88fd67`, consignation `42ea0d62`), rien n'est codé** (mission B de la refonte SPEC 2.0, ADR-307). Décisions du porteur du 02/12/2026 : D1 (résumé d'intention, `RETIRED` à la mission D, mode accéléré), D2 (garde sur l'historique), D3 (contestation tardive et régularisation tardive retirées, écart accepté : OP-N222, ADR-309), D4 (casse au guichet de retour selon SPEC 2.0 §7.9). Comme pour la mission A, la mission **ferme** des chemins : les cas ci-dessous sont surtout des refus ou des retraits ; pas de diagramme de cas d'usage séparé, ils tiennent dans le tableau. Un diagramme `/illustre` de séquence dans `sequence.md` (guichet de retour).

## Cas d'usage propres à cette mission (prévus, non implémentés)

| Cas d'usage | Acteur | Règle | Opération concernée |
|---|---|---|---|
| Restituer un bracelet avec casse au guichet | Caissier (terminal du guichet) | Le terminal affiche les UV perdues ; l'appel vaut confirmation ; en une transaction : caution rendue si remboursable (`DEPOSIT_REFUNDED`), crédits offerts expirés (`PROMO_EXPIRY`), solde payé en casse (`BREAKAGE`, clé `breakage:<portefeuille>:<n°>`), puis `release_media` à solde nul (`CL020` gardé) ; aucun champ ajouté au contrat (FR-003, D4) | `releaseMedia` (`settle_balance` et `balance_refund_transaction_id` retirés) |
| Recharge au guichet refusée au plafond | Caissier | Recharge qui dépasserait le plafond du bracelet : refus avant toute écriture, `422 WALLET_LIMIT_EXCEEDED` (déjà au contrat), plus d'espèces à rendre ; pile au plafond : acceptée (FR-009) | `createCashTopup` |
| Casse en tête du règlement et passage `SETTLING` vers `CLOSED` | Organisateur (serveur de clôture) | Étape `BREAKAGE` première en `SETTLING`, une écriture par portefeuille non vide, jamais annulée ; ensuite `DEPOSIT_FORFEIT`, `PROMO_EXPIRY`, `PITCH_FEES`, `OPERATOR_FEE`, `PLATFORM_FEE` ; passage direct en `CLOSED`, sans `REFUND_WINDOW` ; grand livre `LOCKED` refuse toute écriture (`CL003`) (FR-005 à FR-008) | étapes de clôture (`record_closing_step`, `set_event_status`) |
| Demander ou approuver un remboursement de solde : route absente | Festivalier, caissier, organisateur | Treize opérations retirées du contrat (demandes de remboursement et leurs décisions, réclamations tardives, régularisation tardive, contestation tardive, espèces dues, rendu partiel) : les routes n'existent plus (404) ; `WALLET_REFUND` et `BREAKAGE_REVERSAL` refusés en base (`CL001`) (FR-001, FR-002, FR-004, FR-010) | voir `contracts/api-changes.md` |
| Contestation carte tardive refusée | Prestataire de paiement (webhook) | Contestation reçue après le verrouillage du grand livre : refusée (`CL003`), webhook brut gardé et marqué en échec, journal d'erreur ; **écart de sécurité accepté** jusqu'à la mission H (OP-N222, ADR-309) (FR-012, D3) | `receivePspWebhook`, `record_chargeback` (`p_late = true` refusé) |
| Lire les listes fermées sans les valeurs retirées | Back-office | `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK`, anomalies `LATE_CHARGEBACK` et `CASH_TOPUP_OVER_LIMIT` absentes du contrat ; en base, valeurs gardées pour l'historique et refusées aux nouvelles lignes (`NOT VALID`) (FR-011) | `ApprovalAction`, `Anomaly.kind` |

Hors périmètre : caution (`deposit_policy`), passage en `RETIRED`, moyen « Autre », `CASH_DEPOSIT`, restriction du guichet de retour aux cautions (missions C et D) ; versions futures des contestations (mission H) ; passerelle V2 (`edge_counter_op` garde son découpage, OP-N223).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Bracelets NFC : format, clés, lots, cycle de vie » (guichet de retour : plus de remboursement du solde), « Argent réel : PSP, caisses, rapprochements, versements » (remboursements, espèces dues, contestations tardives retirés) et « Clôture et règlement » (casse définitive, `SETTLING` vers `CLOSED`) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : six cas qui changent ce que le festivalier, le caissier, l'organisateur et le prestataire de paiement peuvent faire, dont un écart de sécurité accepté (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (02/12/2026) : acteurs et six cas, hors périmètre listé ; pas de diagramme de cas d'usage, le seul flux représentable est dans `sequence.md` ; à recaler sur le code à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.

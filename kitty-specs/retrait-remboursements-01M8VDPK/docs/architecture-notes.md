# Notes d'architecture : mission retrait-remboursements-01M8VDPK

> État : **plan finalisé, rien n'est codé** (plan `8426b9aa`, artefacts `1f88fd67`, consignation `42ea0d62`). Aucun conteneur nouveau ; aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (prévus)

- **Base** (PostgreSQL 17) : migration `0104_refund_removal.sql` (le kit `schema_grand_livre_cashless.sql` n'est pas modifié) ; **garde sur l'historique** (D2) : `post_transaction` refuse `WALLET_REFUND` et `BREAKAGE_REVERSAL` en toute source (`CL001`), un grand livre `LOCKED` refuse tout (`CL003`) ; listes fermées en contraintes `NOT VALID` (`approval_request.action`, `anomaly.kind`, `otp_challenge.purpose`, `jurisdiction_profile.breakage_destination`) ; suppression de la table `refund_request` et de cinq fonctions, de `refund_cash_due*`, `open_cash_due_anomaly`, `anomaly_cash_due_guard`, `check_late_claim`, de l'index `journal_transaction_partial_refund_idx` ; `import_statement_lines` et `match_statement_line` réécrites avant le DROP ; `open_event_ledger` ne crée plus `L-ESP-A-RENDRE` ; comptes de casse sans négatif ; cycle `SETTLING` vers `CLOSED` ; `post-roles.sql` allégé. Aucun SQLSTATE nouveau (C-003 sans objet).
- **API centrale** (NestJS) : modules `refunds/` et `late-claims/` supprimés ; `media/lifecycle/` (`cash-due`, `partial-refund` supprimés ; `release.service.ts` : casse au guichet) ; `chargebacks/` (branche tardive retirée, `LOCKED` refusé) ; `closing/` (casse en tête, plus de `REFUND_WINDOW` ni de régularisation) ; moteur du grand livre (plus de découpage de recharge) ; nettoyage de `customer-app`, `customer-auth`, `statements`, `configuration`, `events`, `errors`, `audit`, `debit-authority` ; processus `maintenance-refund-promotion` supprimé.
- **Contrat** (`openapi.yaml`, `contract-baseline.json`, `x-roles`, types TS et Dart) : 13 opérations, 11 schémas et une vingtaine de champs ou valeurs retirés ; **aucun ajout** (C-005) ; nouvelle forme « retrait admis » dans `tools/contract-stability/check.mjs`.
- **Générateurs et scénario** : `scenario_reference.json` (transactions 41 et 42 retirées), `gen_golden.py`, `gen_tests.py` ; `.sql` générés jamais modifiés à la main (C-002).
- **Documents normatifs** : `SPECIFICATION.md`, note aux équipes `docs/NOTE-RETRAITS-MISSION-B.md`.
- **Dépendances** : aucune.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| D2 : garde sur l'historique, suppression des fonctions, routes et tables | Une valeur d'enum ne se retire pas ; les lignes déjà écrites référencent types et comptes ; renforce la sécurité (refus en base en plus du retrait des routes) | Suppression réelle avec remise à zéro des bases (refusée) |
| D3 : contestation tardive et régularisation tardive retirées maintenant ; **écart de sécurité accepté** (règle du 13/10/2026) | Elles dépendent de la fenêtre des réclamations tardives, qui disparaît ; jusqu'à la mission H, une contestation reçue après verrouillage ne s'écrit nulle part (reste dans le webhook brut) ; OP-N222, ADR-309, test de borne | Garder la contestation tardive jusqu'à H |
| D4 : casse au guichet de retour (SPEC 2.0 §7.9) | « Le montant d'un bracelet non utilisé à la fin reste chez nous » (directeur) ; ordre : caution, crédits offerts, casse, restitution, en une transaction | Restitution qui ne rend que la caution et laisse le solde (spec initiale) |
| D1 : `RETIRED` à la mission D ; mode accéléré | B reste centrée sur l'argent ; tests rassemblés en fin de mission | Passage en `RETIRED` dans B |
| Écriture de casse idempotente par clé `breakage:<portefeuille>:<n°>` | Une seule écriture par portefeuille, aucune sur un portefeuille à zéro | Une écriture par étape de clôture |

Écart de sécurité : D3 (soumis et accepté avant d'être codé ; OP-N222, ADR-309, test de borne : `LOCKED` refuse tout type et toute source). Dette consignée : OP-N223 (découpage de la passerelle V2). **Fichiers à faire relire par une personne** : `packages/ledger-sql/migrations/0104_refund_removal.sql` (gardes de `post_transaction`, contraintes `NOT VALID`, DROP, réécriture des relevés), retraits de `post-roles.sql`, `tools/contract-stability/check.mjs` (forme « retrait admis »), `apps/api/src/media/lifecycle/release.service.ts` (ordre du guichet de retour).

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et ligne de détail de la mission.

## Nécessaire pour cette mission ? Oui : cinq décisions dont un écart de sécurité accepté, une migration de retrait et un retrait de contrat de grande taille (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (02/12/2026) : composants, décisions, écart D3 et fichiers à relire listés ; à recaler sur le code à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.

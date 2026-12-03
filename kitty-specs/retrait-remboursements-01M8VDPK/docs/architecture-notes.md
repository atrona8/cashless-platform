# Notes d'architecture : mission retrait-remboursements-01M8VDPK

> État : **review terminée (10/10 approuvés le 02/12/2026), acceptée (925e665e) et consolidée sur feat/retrait-remboursements (b81e66bd) le 02/12/2026, non fusionnée dans main.** Code réuni dans la lane `retrait-remboursements-01M8VDPK-lane-j` (commit de tête `59fa7a9a`), pas encore sur `feat/retrait-remboursements`. Aucun conteneur nouveau ; aucun diagramme dans ce fichier (routage : prose et tableau seuls). Recalé sur le code à la review.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Base** (PostgreSQL 17) : **deux migrations**, `0104_refund_guards.sql` (WP01 : gardes) et `0105_refund_drops.sql` (WP02 : suppressions), et non une seule `0104_refund_removal.sql` comme le plan (nom périmé, `interfaces.md` fait foi) ; le kit `schema_grand_livre_cashless.sql` n'est pas modifié. **Gardes sur l'historique** (D2) : `post_transaction` refuse `WALLET_REFUND` et `BREAKAGE_REVERSAL` en toute source, y compris un lot hors ligne (`CL001`) ; un grand livre `LOCKED` refuse tout (`CL003`, plus d'exception) ; `record_chargeback(…, p_late => true)` refusé (`CL003`) ; listes fermées en contraintes `NOT VALID` (`approval_request.action`, `anomaly.kind`, `otp_challenge.purpose` réduit à `LOGIN`, `jurisdiction_profile.breakage_destination` sans `NONE`) ; cycle `SETTLING` vers `CLOSED`. `0105` : suppression de `refund_request`, des fonctions d'espèces dues, de `anomaly_cash_due_guard`, `check_late_claim` ; `import_statement_lines` et `match_statement_line` réécrites avant le DROP ; `open_event_ledger` ne crée plus `L-ESP-A-RENDRE` ; comptes de casse sans négatif forcé ; `post-roles.sql` allégé de 41 lignes. `pg_temp` ajouté au `search_path` de `release_media` (renforcement, signalé dans l'en-tête de `0105`). Aucun SQLSTATE nouveau (C-003 respecté), aucun rôle `cashless_*` nommé dans les migrations.
- **API centrale** (NestJS) : modules `refunds/` et `late-claims/` supprimés ; `media/lifecycle/` (`cash-due.*`, `partial-refund.*` supprimés ; `release.service.ts` : caution, crédits offerts, casse, restitution) ; `chargebacks/` (branche tardive retirée, `LOCKED` refusé, reprises du webhook) ; `closing/` (six étapes, casse en tête, plus de `REFUND_WINDOW` ni de régularisation, `operator-fee-regularization.ts` supprimé) ; `customer-auth/` (finalité OTP `REFUND_HOLDER` retirée, `LOGIN` seule) ; moteur du grand livre sans découpage de recharge ; `status-matrix.ts` (cycle). Nettoyage de `customer-app`, `statements`, `configuration`, `events`, `errors`, `audit`, `debit-authority` ; processus `maintenance-refund-promotion` supprimé.
- **Contrat** (`openapi.yaml`, `contract-baseline.json`, `x-roles/roles.json`, types TS et Dart) : 13 opérations, 11 schémas, un paramètre, une étiquette, champs et valeurs retirés ; **aucun ajout** (C-005). **50 retraits épinglés** (empreinte et décision ADR-307) dans la baseline.
- **Outil de stabilité** `tools/contract-stability/check.mjs` : forme « retrait admis » (WP08), **étendue par WP09** pour admettre des valeurs déjà épinglées à côté d'un retrait d'`enum` (cas `ProblemCode`) ; un retrait dont le dernier segment est numérique (`/responses/200`) est refusé.
- **Générateurs et scénario** : `scenario_reference.json` (transactions 41 et 42 retirées), `gen_golden.py`, `gen_tests.py` ; `.sql` générés jamais modifiés à la main (C-002). Tests pgTAP : `tests_refund_removal.sql` et `tests_refund_drops.sql` créés ; trois suites de l'ancien domaine supprimées ; **`tests_iban_sealed.sql` réduit aux versements** (cas de la demande de remboursement retirés).
- **Documents normatifs** (WP10) : `SPECIFICATION.md`, `POINTS_OUVERTS.md` (OP-N222 à OP-N229), ADR-309, note aux équipes `docs/passation-B/note-equipes.md` (et non `docs/NOTE-RETRAITS-MISSION-B.md` comme le plan).
- **Dépendances** : aucune.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| D2 : garde sur l'historique, suppression des fonctions, routes et tables | Une valeur d'enum ne se retire pas ; les lignes déjà écrites référencent types et comptes ; renforce la sécurité (refus en base en plus du retrait des routes) | Suppression réelle avec remise à zéro des bases (refusée) |
| D3 : contestation tardive et régularisation tardive retirées maintenant ; **écart de sécurité accepté** (règle du 13/10/2026) | Elles dépendent de la fenêtre des réclamations tardives, qui disparaît ; jusqu'à la mission H, une contestation reçue après verrouillage ne s'écrit nulle part ; OP-N222, ADR-309, tests de borne ; **bloque la production** (confirmé par le porteur le 02/12/2026) | Garder la contestation tardive jusqu'à H |
| D4 : casse au guichet de retour (SPEC 2.0 §7.9) | « Le montant d'un bracelet non utilisé à la fin reste chez nous » (directeur) ; ordre : caution, crédits offerts, casse, restitution, en une transaction | Restitution qui ne rend que la caution et laisse le solde (spec initiale) |
| D1 : `RETIRED` à la mission D ; mode accéléré | B reste centrée sur l'argent ; tests rassemblés en fin de mission | Passage en `RETIRED` dans B |
| Écriture de casse idempotente par clé `breakage:<portefeuille>:<n°>` | Une seule écriture par portefeuille, aucune sur un portefeuille à zéro | Une écriture par étape de clôture |
| L'appel de restitution vaut confirmation (décision du porteur du 02/12/2026, à la relecture de WP05) | Casse voulue ; confirmation côté terminal | Champ ou jeton de confirmation exigé par le serveur (mission D) |

## Écarts plan / implémentation (signalés à la review)

1. **Deux migrations** (`0104_refund_guards.sql`, `0105_refund_drops.sql`) au lieu d'une `0104_refund_removal.sql`.
2. **OP-N223 plus large qu'annoncé** : `edge_counter_op` (migration 0070) exige encore `L-ESP-A-RENDRE` ; toute recharge en espèces `EDGE_SYNC` est refusée (`ACCOUNT_MISSING`), pas seulement le découpage. Refus fermé, passerelle désactivée (mission A) ; ne bloque pas la production.
3. **Contestation sur grand livre verrouillé** : événement du webhook en `RETRY`, 5 reprises puis abandon (`exhausted`, journal `psp.event.retry_exhausted`, alarme 3), aucune écriture (non prévu au plan, consigné dans OP-N222).
4. **OP-N225** (nouveau) : casse au guichet sans confirmation vérifiée par le serveur ; **bloque la production** (décision du porteur du 02/12/2026) ; levée par la mission D.
5. **OP-N222 bloque la production** (confirmé par le porteur le 02/12/2026) ; le plan ne le disait pas.
6. **Limite de l'inventaire NFR-002** (OP-N226) : il détecte les 9 chemins listés et le littéral `WALLET_REFUND` dans `prosrc`, pas une route au nom neutre ni un type construit dynamiquement ; la garde réelle reste `CL001`.
7. **`check.mjs` étendu par WP09** (valeurs déjà épinglées à côté d'un retrait d'`enum`), non prévu au plan.
8. **`tests_iban_sealed.sql` réduit aux versements** (relecture 1 de WP02).
9. Points nouveaux : OP-N224 (anomalies historiques `CASH_TOPUP_OVER_LIMIT` ouvertes), OP-N227 (commentaire de `breakage.ts`, corrigé), OP-N228 (variante `regularization` de `fees.ts` sans appelant), OP-N229 (restes du contrat : `PER_REFUND`, `NET_OF_REFUNDS`, étiquette « App client », `personal_phone`).

Écarts de sécurité : D3 (soumis et accepté avant d'être codé ; OP-N222, ADR-309, tests de borne) et OP-N225 (décision du porteur à la relecture de WP05). Dette consignée : OP-N222 à OP-N229. **Fichiers à faire relire par une personne** : `packages/ledger-sql/migrations/0104_refund_guards.sql`, `packages/ledger-sql/migrations/0105_refund_drops.sql`, `packages/ledger-sql/post-roles.sql`, `apps/api/src/media/lifecycle/release.service.ts`, `apps/api/src/ledger/status-matrix.ts`, `apps/api/src/closing/closing-steps.service.ts`, `apps/api/src/closing/calculators/breakage.ts`, `apps/api/src/chargebacks/chargeback.service.ts`, `apps/api/src/customer-auth/customer-auth.service.ts` et fichiers OTP, `tools/contract-stability/check.mjs`, `tools/contract-stability/contract-baseline.json`, `apps/api/test/integration/transverse/no-balance-refund.spec.ts`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et ligne de détail de la mission.

## Nécessaire pour cette mission ? Oui : cinq décisions dont un écart de sécurité accepté, deux migrations de retrait et un retrait de contrat de grande taille (proposition de l'Agent, à confirmer par le porteur).
## Complet ? Oui pour la review (02/12/2026) : composants recalés sur le code de la lane `j`, écarts plan/implémentation et fichiers à relire listés (proposition de l'Agent, à confirmer par le porteur).
## Validé par : le porteur, le 02/12/2026 (nécessaires et complets pour la review).

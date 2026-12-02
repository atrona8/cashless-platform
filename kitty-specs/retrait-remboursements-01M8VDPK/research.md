# Research — Retrait des remboursements de solde (mission B)

Inventaires faits le 02/12/2026 sur `feat/retrait-remboursements` (base, serveur, contrat). Les numéros de ligne
ci-dessous sont ceux de ce jour ; les lots les revérifient.

## R-01 — Où poser la garde des types retirés

- **Decision**: dans `post_transaction`, nouvelle version en `0104` reprise de `M0060:319-455`.
- **Rationale**: seule fonction qui voit type, source et statut ; tous les écrivains SQL et TS y passent
  (`refund_cash_due` était le seul écrivain SQL de `WALLET_REFUND`, S:1905). La liste `journal_transaction.type`
  (S:436-439, contrainte inline jamais redéfinie) reste pour l'historique.
- **Alternatives**: déclencheur `BEFORE INSERT` sur `journal_transaction` (équivalent, mais une garde de plus à
  maintenir) ; remplacer la contrainte de type en `NOT VALID` (possible, retenu en complément si le lot le juge plus
  simple et le prouve).

## R-02 — Modifier le kit ou ajouter une migration

- **Decision**: tout en `0104` ; `schema_grand_livre_cashless.sql` n'est pas modifié.
- **Rationale**: `0001_schema_reference.sql` inclut le kit (`@include`) ; `migrate.ts` refuse une migration appliquée
  dont l'empreinte change. Les GRANT/REVOKE vivent seulement dans `post-roles.sql`, rejoué après chaque série.

## R-03 — Listes fermées

- **Decision**: DROP puis ADD des contraintes en `NOT VALID` : `approval_request_action_check` (version courante
  `M0038:1291-1297`), `anomaly_kind_check` (`M0038:1280-1286`), `otp_challenge` purpose (`M0081:106`),
  `jurisdiction_profile.breakage_destination` (S:28).
- **Rationale**: les lignes historiques restent lisibles ; toute nouvelle ligne ou mise à jour est contrôlée (D2).
  Tests à adapter : `tests_payments.sql:267-275`, `tests_psp_topups.sql:1141`, `tests_backoffice_writes.sql:24-32`.

## R-04 — `refund_request` et le rapprochement des relevés

- **Decision**: réécrire `import_statement_lines` (M0083:201, refs l.282, 307, 323) et `match_statement_line`
  (M0083:351, refs l.365, 376) sans les branches `refund_request`, puis `DROP TABLE refund_request` et ses cinq
  fonctions. Aucune FK entrante, aucune vue dépendante (0102 vérifiée), `payout` (0085) indépendant.
- **Rationale**: les références plpgsql ne sont pas suivies par `pg_depend` : le DROP réussirait et les fonctions
  casseraient à l'exécution.

## R-05 — Espèces dues

- **Decision**: DROP `refund_cash_due_for_session`, `refund_cash_due`, `open_cash_due_anomaly`,
  `anomaly_cash_due_guard` ; `open_event_ledger` (M0008:15, VALUES l.68) redéfinie sans `L-ESP-A-RENDRE` ;
  `replace_media` (M0082:12-67) sans l'UPDATE l.47-48 ; listes `keep` de `M0084:232` et `:298` sans
  `CUSTOMER_CASH_DUE` ; message de restitution S:1370-1371 sans renvoi à `refund_cash_due`.
- **Rationale**: les comptes déjà créés sont référencés par `posting` ; on cesse de les créer.
- **Passerelle**: `edge_counter_op` (M0070:577-1035) garde son découpage, désormais en échec faute de compte ; chemin
  inerte (`CL070`, mission A). Consigné OP-N223 pour la V2 (ADR-302 point 7 : la passerelle vérifie le plafond).

## R-06 — Recharge au guichet au-delà du plafond

- **Decision**: aucun code nouveau ; retirer le découpage du moteur et du constructeur.
- **Rationale**: en ligne, c'est déjà un refus : `cash-topup.service.ts` passe `source: 'ONLINE'`, le moteur ne lit
  pas la marge, `check_wallet_limits` lève `CL008` → `422 WALLET_LIMIT_EXCEEDED` (déjà au contrat, traduit, testé :
  `cash-topup.spec.ts:242-250`, `cash-topup-refusals.spec.ts:117-124`). Le découpage n'existe que pour
  `OFFLINE_SYNC`/`EDGE_SYNC`, or `TOPUP_CASH` hors ligne est refusé (`OFFLINE_NOT_ALLOWED`) et la passerelle est V2.
- **Alternatives**: pré-contrôle par `readTopupHeadroom` dans le service (rejeté : la base suffit, la marge n'est
  qu'une estimation).

## R-07 — Casse : où et quand

- **Decision**: étape de clôture calculée par le serveur (`calculators/breakage.ts`), première du règlement ; étapes
  `BREAKAGE, DEPOSIT_FORFEIT, PROMO_EXPIRY, PITCH_FEES, OPERATOR_FEE, PLATFORM_FEE` en `SETTLING` ;
  `record_closing_step` (M0084:74-105) impose l'étape précédente.
- **Rationale**: le partage dépend de la configuration résolue par le serveur (`breakage_organizer_bps`, destination) ;
  le réécrire en SQL dans `set_event_status` (S31 de la cible) dépasse B. La mission D, qui pose `RETIRED` au passage
  en `SETTLING`, place ce retrait après la casse (report dans `PROMPTS-A-ENVOYER.md`). La mission G (passage à deux)
  ne change pas l'ordre.
- `OPERATOR_FEE_REGULARIZATION` (filtre `t.type = 'WALLET_REFUND'`, `operator-fee-regularization.ts:42`) : retirée des
  étapes, valeur gardée dans la contrainte (historique). `contract.operator_fee_basis`, `PER_REFUND` : hors B
  (§14.4, ligne `chargeback_bearer`, `operator_fee_basis`) ; sans remboursement, `NET_OF_REFUNDS` vaut `GROSS`.
- **Négatif**: le portefeuille ne peut pas passer en négatif (`CL007`) ; les comptes de casse ne sont plus créés avec
  `allow_negative` (`merchant_account_hot`, S:404-412, CREATE OR REPLACE).

## R-08 — Contestation carte tardive (D3)

- **Decision**: `record_chargeback(…, p_late)` refuse `p_late = true` (`CL003`) ; `chargeback.service.ts` (l.81-110)
  ne passe plus par la branche tardive ; le webhook brut reste stocké, son traitement est marqué en échec.
- **Rationale**: `psp_chargeback_late_anomaly` (M0038:301) exige une anomalie pour `late = true`, or le type
  `LATE_CHARGEBACK` est retiré. Contestation entre `CLOSED` et le verrouillage : écrite normalement (inchangé).
- **Risque accepté**: jusqu'à la mission H (grand livre de l'app, jamais verrouillé), une contestation reçue après
  verrouillage n'est écrite nulle part ; aucun événement réel ; OP-N222, ADR-309.

## R-09 — Outil de stabilité du contrat

- **Decision**: ajouter à `check.mjs` une forme `removal` (pointeur, empreinte du sous-arbre d'avant, décision) et
  comparer les `enum` par valeur.
- **Rationale**: `classify()` (l.170-172) refuse tout REMOVE ou CHANGE ; un retrait au milieu d'un `enum` produit un
  CHANGE et fait glisser les pointeurs `/enum/<i>` (ex. `ProblemCode/enum/96`, `/97`). `check-baseline-decision.mjs`
  exige « Décision du porteur : 01/12/2026 (ADR-307) » dans le commit.
- **Alternatives**: re-figer une nouvelle référence complète (rejeté : perd la trace de ce qui a été retiré).

## R-10 — Ce qui reste hors de B

- `cash_refund_single_max` : renommé `deposit_cash_return_single_max` par la mission D ; il sert au seuil de la
  caution rendue en espèces (`release.service.ts`, jeton sur place).
- `refundDeposit`, `DEPOSIT_REFUNDED`, `refund_deposit*` : caution, gardés.
- `PSP_TOPUP_OVER_LIMIT`, `CASH_DEPOSIT`, `EVENT_PSP_SELECTION`, `KIOSK_RATE_LIMIT` : autres missions (C, H).
- `createCashTopup` : remplacé par la mission C.
- Mission 11c (en pause) : rien de ce qu'elle porte ne sert B, hormis OP-N155 (IBAN de `refund_request`), levé.

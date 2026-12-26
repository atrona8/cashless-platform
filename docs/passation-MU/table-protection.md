# Table de protection de la mission « modèle unique » (FR-007, NFR-005)

Réunion, par WP14, des tableaux tenus lot par lot dans `protection/`. Deux ajouts en fin de document : la liste des
intitulés de tests disparus entre le point de départ (`git merge-base main feat/modele-unique`, `ab731e4b0`) et la
mission, avec la ligne qui justifie chacun, et le résultat de la comparaison des assertions pgTAP.

Chemins des tests d'API : sous `apps/api/test/` ; `T/` : `apps/back-office/test/`. « Règle disparue avec l'ancien
modèle » renvoie à l'ADR-407.

## Tables des lots

### WP01 : contrat d'API

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| Contrat stable, liste blanche stricte (C-003) | `tools/contract-stability/check.test.mjs`, « T11 bis : le openapi.yaml réel du dépôt est admis » | décompte 670 → 672 (ADR-428, ADR-429) | même test |
| Ajouts des missions passées figés | `apps/api/test/unit/contracts/` : six suites à empreintes | attentes inchangées ; les seuls écarts de MU sont d'abord retirés par `withoutMissionMu` | mêmes tests ; `mission-mu-contract.spec.ts`, « withoutMissionMu » |

#### Écart avec `main`, ligne à ligne (comparé à `contract-delta.md`)

| Ligne | Élément |
|---|---|
| R1 | `Event.properties.funds_model` retiré |
| R2 | schéma `FundsModel` retiré |
| R3 | `x-roles` de `requestPayoutBatch`, `exportPayoutBatch`, `listPayoutEntitlements` ; descriptions de `requestPayoutBatch` et `listPayoutEntitlements` |
| R4 | `x-roles` et description de `listPayouts` |
| R5 | `x-roles` et description de `confirmPayout` |
| Textes | descriptions de `createDeskTopup`, `requestDeskDebtWriteoff`, `getDeskDebt`, `getPlatformCashPosition`, `FundsHolder`, `DeskDebt.writeoff_opens_at`, `Payout.result_entry_no`, `ProblemCode` |
| Textes (non nommé) | description d'`EventUpdate` : la mention de `funds_model` part |
| A1, A2 | deux chemins `psp-settlements` |
| A3 | `ApprovalAction` : valeur `PSP_SETTLEMENT` et description |
| A4 | schémas `PspSettlement`, `PspSettlementPage` |

#### Mutation

Retrait d'`Event.identity_mode` : `check.mjs` sort en 2, `mission-mu-contract.spec.ts` échoue (1 sur 16). Contrat rétabli à l'identique.

#### Rouge attendu jusqu'aux lots suivants

- Opérations du virement PSP sans route : WP10.
- Typecheck du back-office : `features/approvals/effects.ts` (`PSP_SETTLEMENT` manque) et lectures de `funds_model` dans
  `features/finance/`, `features/payouts/platform-payouts.tsx`, `features/royalty/royalty-dialogs.tsx` : WP09 et WP11.

### WP03 : suites de la base dans le modèle unique

#### Inventaire des causes (T011)

Seule la dernière cause (D) justifie un changement d'attente. Noms sans le préfixe `tests_`.

| Cause                                                                                         | Suites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Titulaire ou émetteur à l'organisateur dans un montage à la main                           | catalog, pending_offline_notice, definer_search_path, user_profile_functions, vendor_session_key, 10a_rights, 11a_rights, 9b_rights, ops_functions, payment_rights, payment_requests, payments, 14m_reversal_requests, backoffice_writes, backoffice_read_views, claim_key_version, closing_conditions, consume_tap_claim, definer_trigger_writers, edge_replay_anomaly, gateway_v2_guard, kyc_functions, media_batch_functions, media_claim_tap, media_claims, media_reinstate, offline_anomalies, offline_batches, offline_device_vendor, offline_exposure_bounded |
| B. Recharge écrite sans la conversion, `C-CONVERSION` absent, compte d'argent hors plateforme | edge_sync, edge_replication, edge_post_transaction, edge_counter_ops, edge_fixes, offline_snapshots, offline_snapshot_source_candidates, cash_sessions, grand_livre_cashless (généré)                                                                                                                                                                                                                                                                                                                                                                                |
| C. Configuration PSP au nom d'une partie qui n'est plus le détenteur des fonds                | psp_configurations, psp_topups, cash_psp_rights                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D. Attente propre à l'ancien modèle                                                           | payouts, payout_schedule, cash_close_by_method, conversion_guard, desk_other_payment, platform_ledger, platform_views_payout, event_ledger, refund_drops, 14i_royalty                                                                                                                                                                                                                                                                                                                                                                                                |

#### Table de protection (FR-007)

##### Règles réécrites ou attentes changées

| Règle protégée (SPEC ou ADR)                                          | Ancien test (fichier, intitulé)                                                                                                                       | Ce qui change                                                                                                                                | Test actuel (fichier, intitulé)                                                                                                                                                                        |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Émetteur et détenteur des fonds d'un grand livre (ADR-407)            | event_ledger, « émetteur et détenteur = organisateur » ; « détenteur OPERATOR et émetteur OPERATOR : le prestataire »                                 | la plateforme dans les deux cas                                                                                                              | event_ledger, « … = la plateforme » ; « … restent la plateforme »                                                                                                                                      |
| La banque est à la plateforme, le guichet à son détenteur (ADR-407)   | event_ledger, « comptes d'argent au nom du prestataire » ; « détenteur THIRD_PARTY : … titulaire des comptes d'argent » (2 comptes)                   | A-BANQUE à la plateforme, A-TRANSIT inchangé (1 compte au tiers)                                                                             | event_ledger, « banque à la plateforme, guichet au prestataire » ; « … tient le guichet, la plateforme les fonds »                                                                                     |
| Plan de comptes (SPECIFICATION §5.2, ADR-313)                         | event_ledger « 27 comptes », « 28 comptes avec le compte légal » ; refund_drops 25, 26 ; psp_configurations « les 27 … restent »                      | un compte de plus : C-CONVERSION                                                                                                             | mêmes tests, 28 et 29 ; C-CONVERSION ajouté au plan attendu                                                                                                                                            |
| Comptes communs avec le scénario de référence                         | event_ledger, « attributs identiques à ceux de scenario_reference.json »                                                                              | BANK et PSP attendus à la plateforme quel que soit le `owner` du JSON (WP06 peut retirer ce cas)                                             | même test                                                                                                                                                                                              |
| Passage en règlement : dette du guichet (ADR-313)                     | event_ledger, « vers SETTLING : … PSP_RECONCILED »                                                                                                    | condition DESK_DEBT_OPEN en plus                                                                                                             | même test                                                                                                                                                                                              |
| La caisse est tenue par le détenteur du guichet (ADR-407)             | cash_sessions, « titulaire = détenteur des fonds »                                                                                                    | titulaire = organisateur de l'événement                                                                                                      | cash_sessions, « titulaire = détenteur du guichet »                                                                                                                                                    |
| Droit d'un bénéficiaire et borne CL055 (FR-009, ADR-407)              | payouts, droit organisateur 39 225 et commerçant 11 400, lot de quatre lignes                                                                         | bénéficiaires : plateforme et casse légale, lot de deux lignes ; en cours 9 225 (au lieu de 20 625)                                          | payouts, « droit net de la plateforme : 39 225 », « lot multi-bénéficiaires : deux lignes » et suivants                                                                                                |
| Échec d'un versement : droit recrédité                                | payouts, « échec de la ligne 4 » (commerçant)                                                                                                         | ligne de la plateforme (L-PLT-VERS)                                                                                                          | payouts, « échec de la ligne 3 », « droit net recrédité de 9 225 »                                                                                                                                     |
| Seules la plateforme et la casse légale sont payées par lot (ADR-407) | payouts, « participation d'un autre commerçant », « bénéficiaire sans compte de droits », « organisateur d'un autre prestataire »                     | organisateur, commerçant (CL001) et prestataire (CL098) refusés d'emblée                                                                     | payouts, « lot : organisateur refusé », « lot : commerçant refusé », « lot : prestataire refusé », « bénéficiaire inconnu », « compte qui ne correspond pas », « bénéficiaire d'un autre prestataire » |
| Un même lot ne paie pas le prestataire                                | payouts, « OPERATOR et LEGAL … même bénéficiaire » (CL001)                                                                                            | refus CL098 (versement unique)                                                                                                               | payouts, « OPERATOR et LEGAL dans un même lot : refusé »                                                                                                                                               |
| Règlement à deux personnes (0140)                                     | payouts, règlements par `settle_payout`                                                                                                               | `settle_payout` refuse un grand livre plateforme : la suite règle par `settle_payout_core` (fonction d'écriture, non exécutable par un rôle) | payouts, « règlement direct refusé en modèle plateforme »                                                                                                                                              |
| Détenteur des fonds figé ; titulaire PSP = détenteur (ADR-407)        | psp_configurations, « choix valide dont le titulaire ne correspond plus » et « titulaire rétabli » (simulés en changeant le détenteur du grand livre) | ce changement est désormais refusé par la base                                                                                               | psp_configurations, « détenteur des fonds du grand livre : non modifiable », « choix toujours résolu » ; refus du défaut d'un autre titulaire (CL042) sur ORANGE_MONEY                                 |
| Redevance : PAID exige le versement lié (ADR-413)                     | 14i_royalty, « CONFIRM_PAYMENT depuis TO_PAY » (sans versement)                                                                                       | refus sans versement, succès avec un versement confirmé posé en préparation                                                                  | 14i_royalty, « sans versement : refusé (CL101) » puis « CONFIRM_PAYMENT depuis TO_PAY »                                                                                                                |
| Numérotation des versions d'une configuration                         | psp_configurations, « numéro = ancienne + 1 » (par la fonction)                                                                                       | la version des configurations plateforme est posée par le montage (OP-N237)                                                                  | psp_configurations, « create_psp_configuration : version suivante = ancienne + 1 » (ajouté)                                                                                                            |
| Événement sans configuration PSP : CL042                              | psp_topups, portefeuille de l'événement 2 (détenteur différent)                                                                                       | portefeuille de l'événement 5 (organisateur sans configuration)                                                                              | psp_topups, même intitulé                                                                                                                                                                              |

##### Règles disparues avec l'ancien modèle (ADR-407)

| Règle protégée (SPEC ou ADR)                                             | Ancien test (fichier, intitulé)                                                                                                                                                                 | Ce qui change                                                                   | Test actuel (fichier, intitulé)                                                                                     |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| règle disparue avec l'ancien modèle (ADR-407)                            | platform_ledger : section LEGACY (plan de comptes au détenteur, tiers, prestataire), caisses et A-PSP LEGACY, « mêmes comptes qu'un grand livre LEGACY » (2), défauts LEGACY, caisses n° 3 et 4 | retiré                                                                          | le plan complet PLATFORM reste comparé par platform_ledger (égalité du plan attendu) ; défauts : single_funds_model |
| règle disparue avec l'ancien modèle (ADR-407) ; colonne retirée par WP13 | platform_ledger : immuabilité de `funds_model` et contraintes CHECK ; platform_views_payout : « changer le modèle … refusé » (3)                                                                | retiré                                                                          | single_funds_model, « aucune table ni vue ne porte funds_model » (WP13)                                                                            |
| règle disparue avec l'ancien modèle (ADR-407)                            | platform_views_payout : vues et versements LEGACY (7), dont « un versement par bénéficiaire », « borne par droit CL055 »                                                                        | retiré                                                                          | en plateforme : platform_views_payout « au-delà de son droit, CL055 » ; payouts CL055                               |
| règle disparue avec l'ancien modèle (ADR-407)                            | payout_schedule : « LEGACY inchangé », « LEGACY : aucun versement lié », « LEGACY : paiement sans versement inchangé »                                                                          | retiré ; « rien pour LEGACY, avant SETTLING… » devient « rien avant SETTLING… » | payout_schedule, « paiement sans versement : CL101 »                                                                |
| règle disparue avec l'ancien modèle (ADR-407)                            | cash_close_by_method : section LEGACY (4)                                                                                                                                                       | retiré                                                                          | sections plateforme de la même suite                                                                                |
| règle disparue avec l'ancien modèle (ADR-407)                            | conversion_guard : « LEGACY : … » (5)                                                                                                                                                           | retiré                                                                          | refus et condition DESK_DEBT_OPEN en plateforme (section 6)                                                         |
| règle disparue avec l'ancien modèle (ADR-407)                            | desk_other_payment : « LEGACY : … » (7), dont CL093 hors plateforme                                                                                                                             | retiré                                                                          | sections plateforme ; CL093 ne peut plus viser un grand livre LEGACY                                                |
| règle disparue avec l'ancien modèle (ADR-407) ; colonne retirée par WP13 | platform_ledger, « PLATFORM : le grand livre recopie le modèle de l'événement »                                                                                                                 | retiré                                                                          | single_funds_model, « aucune table ni vue ne porte funds_model » (WP13)                                                                  |

##### Montages changés sans changement d'attente

Une ligne par fichier : titulaire et émetteur à la partie PLATFORM (`tests/_platform_party.sql`, `pg_temp.plt()`).

- catalog, pending_offline_notice, definer_search_path, user_profile_functions, vendor_session_key : titulaire.
- 10a_rights, 11a_rights, 9b_rights, ops_functions (et `owner_party_id` d'A-BANQUE), payment_rights, payment_requests, payments : titulaire.
- 14m_reversal_requests, backoffice_writes, backoffice_read_views, claim_key_version, closing_conditions, consume_tap_claim : titulaire.
- definer_trigger_writers, edge_replay_anomaly, gateway_v2_guard, kyc_functions, media_batch_functions, media_claim_tap : titulaire.
- media_claims, media_reinstate, offline_anomalies, offline_batches, offline_device_vendor, offline_exposure_bounded : titulaire.
- edge_replication, edge_post_transaction : recharges en quatre lignes.
- edge_counter_ops : recharges en quatre lignes, financement en TOPUP ; portefeuille 32 à 100 000 au lieu de 120 000 (la recharge est désormais soumise au plafond).
- edge_fixes : financement en TOPUP à quatre lignes (au lieu de PSP_SETTLEMENT).
- edge_sync, offline_snapshots, offline_snapshot_source_candidates : titulaire des comptes d'argent, C-CONVERSION, quatre lignes.
- cash_sessions : quatre lignes ; compte PSP de la garde de rôle au nom de la plateforme (sinon le refus viendrait de 0146).
- cash_psp_rights : configurations à la plateforme, quatre lignes (dont l'écriture forgée A7, toujours refusée par la garde de caisse, CL029), A-PSP-X53 à la plateforme.
- psp_topups, psp_configurations : configurations à la plateforme (insertion en préparation, OP-N237), quatre lignes.
- receipts_gaps_loss, desk_debt_open_at : colonne `funds_model` retirée des insertions.
- grand_livre_cashless (`gen_tests.py`) : titulaire, C-CONVERSION par grand livre, comptes PSP à la plateforme, quatre lignes. 386 assertions avant et après.

#### Assertions jouées, avant (sans 0146) et après

| Suite                                                 | Avant | Après    |
| ----------------------------------------------------- | ----- | -------- |
| 14i_royalty                                           | 93    | 94       |
| cash_close_by_method                                  | 132   | 128      |
| conversion_guard                                      | 56    | 51       |
| desk_other_payment                                    | 127   | 120      |
| payout_schedule                                       | 161   | 158      |
| payouts                                               | 126   | 130      |
| platform_ledger                                       | 58    | 26       |
| platform_views_payout                                 | 172   | 162      |
| psp_configurations                                    | 165   | 166      |
| single_funds_model, single_funds_model_upgrade (WP02) | -     | 61 et 10 |

Toutes les autres suites jouent le même nombre d'assertions. Hors suites de WP02 et scénario (WP06) : 9 473 avant, 9 418 après (-55).

#### Batterie complète

`reset-db` puis `PARTS=2 pgtap-par.sh` : 122 suites, 118 vertes. Rouges : refund_drops (44), 14k_rights (5), 9b_rights (3), connus avant le lot (inventaire des rôles), et `scenario_reference_test.sql` (WP06).

#### Mutations

Garde désactivée en tête d'une copie temporaire de la suite, qui rougit :

- `royalty_payout_link_guard` : 14i_royalty, « sans versement : refusé » ;
- `account_purpose_guard` : cash_psp_rights, A6 ;
- `event_psp_selection_guard` : psp_configurations, les refus du déclencheur ;
- `ledger_platform_holder_guard` : psp_configurations, « détenteur … non modifiable ».

#### Pour les lots suivants

- WP06 : event_ledger compte « 24 comptes communs avec scenario_reference.json » ; si le JSON gagne C-CONVERSION, passer à 25.
- WP07 : payouts et 14i_royalty supposent les refus actuels de `settle_payout` et le double cas des fonctions de 0140.
- WP13 : platform_ledger et platform_views_payout ne nomment plus `funds_model`.
- edge_replication a échoué une fois en cours de lot (assertions 52 à 98), puis est passée à chaque rejeu, dont la batterie finale.

### WP04 : protection des tests (aide commune, paiements, bracelets, hors ligne)

Aide commune : `apps/api/test/support/conforming-ledger.ts` (`interfaces.md` §5), testée par
`test/integration/transverse/conforming-ledger.spec.ts`. Aucun test retiré ni passé en `skip`, aucun montant attendu changé.

#### Attente changée

| Règle protégée (SPEC ou ADR)                                       | Ancien test (fichier, intitulé)                                                 | Ce qui change                                                                                 | Test actuel (fichier, intitulé) |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------- |
| Garde CL006 : le crédit du portefeuille n'est pas refusé sous EDGE | `debit-authority/debit-paths-refused.spec.ts`, « dernier recours SQL (CL006)… » | `not.toBe('CL006')` devient `toBe('OK')` (plus strict : la recharge passe par `C-CONVERSION`) | même fichier, même intitulé     |

#### Montages changés (attentes inchangées)

| Fichier (`apps/api/test/`)                                                                         | Changement de montage                                                                                                |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `support/media-fixtures.ts`                                                                        | partie plateforme, grand livre et recharge par l'aide commune                                                        |
| `support/fake-customer.ts`                                                                         | recharge par `fundWallet`                                                                                            |
| `support/cash-fixtures.ts`                                                                         | plus de `funds_model` écrit ; option `fundsModel` tolérée, à retirer par WP05                                        |
| `integration/engine/mini-fixture.ts`                                                               | grands livres ouverts par `open_event_ledger` (comptes communs créés par le produit), compte PSP par `addPspAccount` |
| `integration/transverse/fixtures.ts`                                                               | grand livre écrit à la main, titulaire et émetteur : la plateforme                                                   |
| `integration/controls/ops-harness.ts`                                                              | idem ; `A-BANQUE` tenu par la plateforme                                                                             |
| `integration/operator-console/console-world.ts`                                                    | idem                                                                                                                 |
| `integration/snapshots-signer/support.ts`                                                          | idem (grand livre sans compte)                                                                                       |
| `integration/media/tap-claim-race.spec.ts`                                                         | idem (grand livre sans compte)                                                                                       |
| `integration/media/release-chaining.spec.ts`                                                       | alimentation de la caisse par `fundWallet` (`TOPUP_CASH`)                                                            |
| `integration/edge/edge-sync-guard.spec.ts`                                                         | lignes de recharge avec conversion soldée                                                                            |
| `integration/debit-authority/debit-paths-refused.spec.ts`                                          | idem pour l'écriture `TOPUP`                                                                                         |
| `integration/edge/routes/support.ts`, `edge/sync/sync-support.ts`, `edge/sync/sync-writer.spec.ts` | recharge par `fundWallet`, même source et même clé                                                                   |

Les `INSERT INTO ledger` restants sont écrits à la main pour des suites qui comptent exactement leurs comptes ou
qui n'ont pas d'événement ; chacun porte sa raison en commentaire. Le titulaire reste contrôlé par la garde de WP02.

#### Mutations de l'aide commune (jouées au premier plan, puis rétablies et comparées)

| Contrôle retiré                                        | Échec constaté                                           |
| ------------------------------------------------------ | -------------------------------------------------------- |
| `ON CONFLICT (id)` d'`ensurePlatformParty`, base neuve | « appels simultanés » : `duplicate key` sur `party_pkey` |
| lignes `C-CONVERSION` de `fundWallet`                  | « titulaires, conversion soldée et somme nulle »         |

### Table de protection, lot WP05 (tests de l'API, part 2)

Chemins sous `apps/api/test/integration/`. « Disparue » : règle disparue avec l'ancien modèle (ADR-407).

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| Un versement à deux personnes, auteur distinct du valideur (FR-010) | payouts/payout-batch, « FR-010 … SUPERVISOR et CASHIER : 403 » | organisateur refusé aussi (plus strict) | payouts/payout-batch, « FR-010 … organisateur, SUPERVISOR et CASHIER : 403 » |
| Un lot ne paie que la plateforme et le compte légal (ADR-418, 420) | payouts/payout-batch, « rôle selon le bénéficiaire … et inversement » | la séparation organisateur / prestataire disparaît : ni l'un ni l'autre n'est payable | payouts/payout-batch, « un lot ne paie que la plateforme et le compte légal … » |
| Sans le rôle du lot, pas de décision, demande PENDING (FR-013, FR-014) | payouts/payout-batch, « lot mixte … » ; payouts/payout-guard-decision, « approbation / refus d'un lot mixte par une seule classe … » | le lot à deux rôles n'existe plus | payouts/payout-batch, « valideur sans le rôle du lot … » ; payout-guard-decision, « approbation sans le rôle du lot … », « refus sans le rôle du lot … » |
| Le justificatif n'est pas lu sans le rôle du lot (OP-N160 b) | payouts/payout-mixed-visibility, « … une seule classe » | export : 403 exigé | payout-mixed-visibility, « lot vu par un détenteur d'un rôle que le lot ne demande pas » |
| Échec ni déclaré ni validé par le préparateur ou le valideur (décision 18) | payouts/payout-confirm, « décision 18 : FAILED refusé 403 … » et « la base refuse … ; CONFIRMED à une personne passe » | saisie puis validation par la plateforme (ADR-397, 418) ; « CONFIRMED à une personne » : disparue, la base le refuse (CL098) | payout-confirm, les deux tests « décision 18 … » |
| Un seul PAYOUT_CONFIRMED sous concurrence (NFR-001) | payouts/payout-concurrency, « 50 résultats concurrents … » | 50 saisies puis 50 validations | payout-concurrency, « 50 saisies puis 50 validations concurrentes … » |
| L'organisateur n'a pas accès aux versements (SPEC §11.4) | payouts/payout-schedule, « … il lit en LEGACY » ; entitlements, « rôles : SUPERVISOR et CASHIER 403 » | 403 sur les droits, la liste, l'export et la demande (plus strict) ; la demande d'approbation d'un versement reste lisible par l'organisateur (OP-N391, WP09) | payout-schedule, « SPEC §11.4 : organisateur sans accès aux versements » ; entitlements, « rôles : organisateur, SUPERVISOR et CASHIER 403 … » |
| La redevance n'est PAID qu'avec le versement confirmé qui la paie (ADR-413) | royalty/royalty, confirm-payment sans `payout_id` (200) | sans versement : 409 ROYALTY_PAYOUT_MISMATCH, ajouté | royalty/royalty, « valider (plateforme) … confirmer le paiement » |
| Personne ne paie hors plateforme, même charge falsifiée (ADR-418) | platform-conversion/operator-payout, « 5. LEGACY : un versement à un commerçant … » | disparue ; remplacée par le refus de la base | operator-payout, « 5. charge falsifiée (bénéficiaire prestataire) … » |
| Créance de guichet, conversion à la recharge | desk-debt, « LEGACY : getDeskDebt à zéro … » ; topup-conversion, « même parcours sur un grand livre LEGACY … » | disparues | retirés |
| « Autre » refusé hors modèle plateforme | desk-topup-other, « grand livre LEGACY › « Autre » : 409 … » ; loss, « grand livre LEGACY : 409 » | disparue | retirés (autre grand livre : loss, « achat d'un autre grand livre … : 404 ») |
| Les écarts d'un grand livre ne montrent pas ceux d'un autre | other-payments/gaps, « grand livre LEGACY › liste vide » | second événement du même prestataire | gaps, « autre grand livre du même prestataire › liste vide … » |
| Fermeture refusée sur comptage périmé (ADR-421) | cash-sessions/stale-count, LEGACY et PLATFORM | une seule passe ; les cas sautés en LEGACY restent joués | stale-count, « comptage périmé » |
| Recharge en espèces : lignes exactes | topups/desk-topup, « recharge réussie … » | deux lignes C-CONVERSION en plus (ADR-407) | même intitulé |
| Choix de PSP : ACTIVE, organisateur, moyen, titulaire = détenteur des fonds | psp-configurations/event-selection et selection-action (titulaire organisateur) | titulaire plateforme ; le titulaire organisateur passe dans les refus ; témoin accepté ajouté ; configuration et suspension posées en base | mêmes intitulés |

Montage seul, attente inchangée : `payout-fixtures.ts`, `payout-export.spec.ts` (hors deux attentes : un lot aux lignes
forgées demande aussi le rôle de l'organisateur ; « `OPERATOR_ADMIN` seul : 403 » ajouté par WP16 ; noms CSV dangereux posés en base sur
des lignes falsifiées), `entitlements.spec.ts`, `closing-world.ts` et `closing-order.spec.ts` (versements joués par
`scenario/payouts.ts`), `platform-fixtures.ts`, `royalty-fixtures.ts`, `receipt-fixtures.ts`, `cash-fixtures.ts`
(option `fundsModel` remplacée par `eventStaff`), `conforming-ledger.ts` (date de financement par défaut prise à la base).

Aucun contrôle de production ajouté : pas de mutation à vérifier.

Reste à WP16 : `invariants-cloture/concurrency.spec.ts`, bloc « versements » (4 tests rouges : lignes de commerçant). La
concurrence de validation et de résultat est rejouée par `payouts/payout-concurrency.spec.ts` ; le rejeu d'une demande et
le SC-002 (cumul de deux lots, après FAILED recrédité) sont à réécrire sur le versement unique.

### WP06 : scénario de référence dans le modèle unique

Scénario : 41 transactions, 84 assertions pgTAP (avant : 46 et 61). Les montants ci-dessous viennent des règles
(SPEC §4.4, §5.2 à §5.4, §11.4, §12.1 ; ADR-309, ADR-313, ADR-413) et des paramètres du scénario, pas d'un résultat.

#### Calcul indépendant (francs CFA ; 1 FCFA = 1 UV)

**Portefeuilles après le festival (payant)** : W01 = 20 000 - 1 000 - 6 000 - 4 000 = 9 000 ; W02 = 15 000 - 1 000 -
12 000 = 2 000 ; W03 = 30 000 - 1 000 - 9 000 - 7 500 = 12 500 ; W04 = 10 000 - 1 000 - 6 000 + 6 000 - 3 000 - 6 000
= 0 ; W05 = 25 000 - 1 000 - 2 000 - 8 000 - 5 000 + 2 000 = 11 000. Offert W06 : 6 000 - 4 000 - 1 000 = 1 000.

**Casse** : 9 000 + 2 000 + 12 500 + 11 000 = 34 500 ; 80 % organisateur 27 600, 20 % prestataire 6 900.
**Cautions** acquises 2 000. **Crédits offerts** expirés 1 000.

**Commerçants** : BAR 4 000 + 7 500 + 6 000 - 6 000 + 3 000 + 4 000 = 18 500 ; FOOD 30 000 - 12 % = 26 400 ;
TEE 20 000 - 10 % = 18 000. **Droits de place** 25 000 TTC (21 186 + 3 814 de taxe), pris à FOOD (15 000) et TEE
(10 000), BAR prépayé. Restent FOOD 11 400, TEE 8 000, BAR 18 500, soit 37 900.

**Commissions** HT 610 + 915 + 508 + 102 + 915 + 1 017 + 678 = 4 745 ; taxe 855. Frais d'activation 5 000 = 4 237 + 763.
Taxe organisateur : 855 + 763 + 3 814 = 5 432.

**Frais du prestataire** : 3 % de 100 000 + 6 × 500 = 6 000 TTC (5 085 + 915). **Redevance** : 20 % de 5 085 = 1 017
(862 + 155). **Frais des PSP** 200 + 225 + 750 = 1 175. **Guichet** : 10 000 + 2 000 + 25 000 = 37 000 attendus,
36 800 comptés (écart 200) ; anomalie de 3 000, portée en pertes organisateur avec l'écart : 3 200.

**Droits** : organisateur 4 745 + 21 186 + 4 237 + 5 432 + 27 600 + 2 000 - 5 000 - 1 175 - 6 000 - 3 200 = 49 825 ;
prestataire 5 085 + 915 + 6 900 - 1 017 = 11 883 ; commerçants 37 900 ; redevance 1 017.

| Total | Montant |
|---|---|
| Argent reçu : PSP 65 000 + espèces 37 000 | 102 000 |
| Frais PSP (retenus sur les virements) | 1 175 |
| Écart de caisse | 200 |
| A-BANQUE = 36 800 + 19 800 + 14 775 + 29 250 | 100 625 |
| Versement unique au prestataire : 49 825 + 11 883 + 37 900 | 99 608 |
| Redevance versée à la plateforme (demande à deux, ADR-418) | 1 017 |
| Soldes restant à verser | 0 |
| Restent au bilan : L-PLT-REDEV -862, L-PLT-TVA -155, L-PLT-VERS +1 017 | somme 0 |

**Seconde méthode** (par l'argent, sans les droits) : 102 000 - 1 175 - 200 = 100 625 = 99 608 + 1 017 + 0.
Les 102 000 reçus sont 100 000 d'UV payées et 2 000 de cautions. Couverture : converti 100 000 = émis 100 000 =
dépensé 60 500 + casse 34 500 + autres sorties 5 000 ; écart 0 ; rien sur les portefeuilles payants.

#### Preuve rouge (base arrêtée à `0145`, grand livre `LEGACY` par défaut)

Le montage passe (émetteur et détenteur plateforme). Premier échec : assertion 34, « avant SETTLING : dette du
guichet soldée » (`desk_debt` sans ligne en `LEGACY`). Premier échec d'écriture : **T36**, versement unique
(assertion 52, `P0002 Objet introuvable` dans `validate_payout`) : aucun versement préparé en `LEGACY`.
Après migration complète : 84 sur 84.

#### Table de protection

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| Ordre de clôture, casse d'abord (ADR-309) | `scenario_reference_test.sql` (T30 à T43, places avant casse) | ordre casse, cautions, offerts, places, frais, redevance ; refus `CL019` ajouté | même fichier, « étape hors ordre refusée » |
| Un seul versement au prestataire (ADR-413) | même fichier, T33 à T40 (versements par partie, échec TEE) | T36 versement unique 99 608, échec puis refait (T39, T40) | même fichier, T36 à T41 |
| Versements à deux personnes (ADR-397, ADR-418) | `closing-journey.spec.ts`, « versements T33 à T40 » | lots organisateur et prestataire : règle disparue avec l'ancien modèle (ADR-407) ; refus de saisir et valider seul gardé | `closing-journey.spec.ts`, « T36 et T37 », « T38 à T41 » |
| Lot organisateur refusé en modèle unique | (aucun) | ajouté : 409 `PAYOUT_TRANSITION_REFUSED` | « T36 et T37 » |
| Argent reçu = droits (§5.4) | soldes finaux avec `L-ORG-VERS`, `L-OPE-VERS` | après versement tous les droits à 0 ; 100 625 = 99 608 + 1 017 | `expected.before_payouts` et `after_closing`, couverture |
| Conversion en UV (ADR-313) | `festival-builders.spec.ts`, « recharge en espèces » | deux lignes `C-CONVERSION` attendues | même test |
| Constructeurs des versements | `closing-builders.spec.ts`, T33 à T40 (FOOD, TEE, BAR, organisateur) | montants et numéros du nouveau scénario ; le multi-bénéficiaire n'existe plus dans le scénario | même fichier, `ROYALTY_BATCH_NO`, `UNIQUE_*` |
| Chaque frais porte sa règle | `api-config-replay.spec.ts` | les versements (`PAYOUT_%`) ne sont pas des frais ; « > 40 » devient « = 31 » | même test |

#### Comment les versements sont joués

Le constructeur du moteur refuse les montants négatifs : il ne sait pas écrire le versement unique (droits de signes
opposés). Les T36 à T41 passent donc par le chemin de production (`ops_prepare_due_payouts`, `validate_payout`,
`create_payout_batch`, `enter_payout_result`, `validate_payout_result`), et leurs lignes sont comparées au scénario
(`gen_golden.py`, `apps/api/test/scenario/payouts.ts`). Montages gardés dans `apps/api/test/scenario` : le scénario
n'a pas modifié `apps/api/test/support`.

#### Mutations

| Mutation | Effet constaté | Rétabli |
|---|---|---|
| 1 FCFA déplacé de `L-ORG-FFEST` à `L-ORG-PLACE` dans T36 (somme toujours nulle) | pgTAP « T36 ... lignes écrites par la base » et `replay.spec.ts` « T36-T41 » rouges | oui, fichiers identiques |
| Contrôle d'ordre retiré de `record_closing_step` (dans la transaction annulée du test) | « étape hors ordre refusée (casse d'abord) » rouge | oui (`ROLLBACK`) |

#### Constat à soumettre

Après `PAYOUT_FAILED` du versement unique, la base recrédite tout le montant sur `L-OPE-VERS` (compte d'origine,
§5.3). Les montants sont justes, mais le justificatif du versement refait tient en une seule ligne `L-OPE-VERS` : le
détail par commerçant et organisateur (§11.4) n'est plus lisible que sur le versement échoué. Non corrigé.

### WP07 : fonctions et vues sans double cas

Migration `0147_single_funds_model_functions.sql` : 15 fonctions et 4 vues reprises de leur
définition réelle (base à `0146`). Propriétaire, droits, `SECURITY`, volatilité et `search_path`
identiques (comparaison avant / après, seules les lignes annoncées changent).
`event_funds_model_frozen`, la garde de `0146` et la colonne restent jusqu'à `0149` (WP13).

#### Table de protection (FR-007)

| Règle protégée (SPEC ou ADR)                  | Ancien test (fichier, intitulé)                                          | Ce qui change                                 | Test actuel (fichier, intitulé)                       |
| --------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------- | ----------------------------------------------------- |
| Comptes communs avec le scénario de référence | event_ledger, « 24 comptes communs »                                     | 25 : C-CONVERSION est dans le scénario (WP06) | event_ledger, « 25 comptes communs »                  |
| Compte légal rattaché au prestataire          | payouts, « bénéficiaire d'un autre prestataire » (`PLATFORM` + `85b002`) | ligne `LEGAL` + `85a002`, même refus CL001    | payouts, même intitulé                                |
| Corps d'`open_event_ledger` figé              | psp_configurations, « corps de 0105 (sans A-ESP-A-RENDRE) »              | empreinte du corps repris par `0147`          | psp_configurations, « corps de 0147 (modèle unique) » |

Aucun autre test retiré ni attente changée. Ajouté : `tests_single_model_functions.sql` (21).

#### Refus devenus plus larges ou sans objet

- `settle_payout` refuse tout appel (CL098 ; introuvable et autre prestataire inchangés).
- `royalty_payout_link_guard` : la preuve « versement confirmé » vaut pour toute redevance payée.
- Vues : filtre de portée (`EVENT`, `ORGANIZER`) au lieu du modèle. Depuis `0146`, un grand livre
  `OPERATOR_BILLING` passait l'ancien filtre : il est de nouveau écarté.

#### T083 (ADR-431, précision du porteur du 25/12/2026)

Nouvelle vue de lecture `operator_payout_justification_detail` (fin de `0147`) ;
`operator_payout_justification_for_platform` la lit ; `SELECT` à `cashless_app` seul
(`post-roles.sql`). `validate_payout` et `operator_payout_justification` inchangées. L'API lit
encore la vue actuelle (WP09).

| Règle protégée (SPEC ou ADR)    | Ancien test (fichier, intitulé)                        | Ce qui change                       | Test actuel (fichier, intitulé) |
| ------------------------------- | ------------------------------------------------------ | ----------------------------------- | ------------------------------- |
| Liste fermée des vues (ADR-431) | payment_rights, « vues ajoutées depuis la mission 5a » | une vue de plus, fermée en écriture | payment_rights, mêmes intitulés |

Ajouté : `tests_payout_justification_retry.sql` (39) ; `tests_single_model_functions.sql` couvre
aussi la cinquième vue (grand livre `OPERATOR_BILLING` écarté).

### WP08 : virement d'un PSP vers la banque, en base

Migration `0148_psp_settlement.sql` : table `psp_settlement`, `record_psp_settlement`, action
`PSP_SETTLEMENT` ; droits dans `post-roles.sql` section 31. Aucune fonction existante reprise.

#### Table de protection (FR-007)

Aucun test retiré. Quatre listes fermées gagnent les objets du lot :

| Règle protégée (SPEC ou ADR)    | Ancien test (fichier, intitulé)                                   | Ce qui change                                  | Test actuel (fichier, intitulé) |
| ------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------- | ------------------------------- |
| Liste des fonctions de l'API    | execute_grants, « cashless_app : liste exacte »                   | `record_psp_settlement` en plus                | même intitulé                   |
| Liste des actions à deux        | payments, « approval_request_action_check : aucune autre action » | 30 au lieu de 29 (`PSP_SETTLEMENT`, ADR-429)   | même intitulé                   |
| Liste des tables                | offline_rights, « aucune table de public hors de la liste »       | `psp_settlement` en plus                       | même intitulé                   |
| Déclencheurs des tables `psp_*` | psp_topups, « automate, ajout seul, plafond, immuabilité »        | les deux déclencheurs d'ajout seul du virement | même intitulé                   |

Ajouté : `tests_psp_settlement.sql` (90). Retouches de la relecture de WP07 : ligne manquante dans
`protection/WP07.md` ; `tests_payout_justification_retry.sql` passe de 39 à 52.

### WP09 : serveur sans double cas

Le serveur ne lit plus le modèle des fonds : moteur, versements, dette du guichet, achats « Autre »,
clôture et événements n'ont qu'une branche. La réponse d'un événement n'a plus `funds_model`.

#### Lignes des calculateurs de clôture

`builtLines` forçait `LEGACY`. Seule la conversion en UV (`topup.ts`) lisait le modèle. Avant le
retrait, `builtLines` a été instrumenté pour construire chaque commande avec les deux modèles :
suites `closing` et `scenario`, 20 comparaisons (`BREAKAGE` 9, `OPERATOR_FEE` 6, `PLATFORM_FEE` 5),
toutes identiques. `PITCH_FEE`, `MERCHANT_DEBT_TRANSFER`, `DEPOSIT_FORFEITED` et `PROMO_EXPIRY` ne
passent pas par `builtLines` : le moteur les construit avec le grand livre réel.

#### Conditions retirées : qui passait, qui passe

| Endroit                                                      | Avant (tout grand livre est `PLATFORM`)                                 | Après                                                                                                 |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `requestPayoutBatch`, rôle d'entrée                          | organisateur et prestataire ; corps lu avant le refus de l'organisateur | `OPERATOR_ADMIN` ; autre : 403 avant le corps                                                         |
| `listPayoutEntitlements`, `listPayouts`, `exportPayoutBatch` | organisateur refusé par la portée (403, 404 chez un autre prestataire)  | organisateur : 403 ; `OPERATOR_ADMIN` et, pour la liste, `PLATFORM_ADMIN` inchangés                   |
| demande d'approbation `PAYOUT` (lecture, liste)              | `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` (OP-N391)                         | `OPERATOR_ADMIN` ; organisateur : 404, absente de sa liste                                            |
| export d'une ligne commerçant ou organisateur (forgée)       | détenteur des deux rôles                                                | personne (403)                                                                                        |
| `confirmPayout`                                              | plateforme (saisie) ; prestataire et organisateur : corps lu puis 403   | `PLATFORM_ADMIN` ; `OPERATOR_ADMIN` : 403, ou 404 sur un versement inconnu ou d'autrui ; autres : 403 |
| `confirm`, branche `settle_payout` (une seule personne)      | jamais atteinte                                                         | retirée : saisie puis validation par deux personnes                                                   |
| `PlatformPayoutGuard`, justificatif de la plateforme         | `PLATFORM_ADMIN` sur grand livre `PLATFORM`                             | `PLATFORM_ADMIN` (justificatif : événement seulement)                                                 |
| dette du guichet (lecture, demande, exécution)               | mêmes rôles ; cas à zéro et 409 pour l'ancien modèle                    | mêmes rôles                                                                                           |
| perte d'un achat « Autre »                                   | mêmes rôles                                                             | mêmes rôles                                                                                           |

Aucun droit ne s'élargit.

#### Table de protection (FR-007)

| Règle protégée (SPEC ou ADR)                                 | Ancien test (fichier, intitulé)                                                | Ce qui change                                                                   | Test actuel (fichier, intitulé)                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Organisateur sans accès aux versements (SPEC §11.4, ADR-407) | payout-mixed-visibility, « lecture seule : visible… »                          | attente inversée : 200 → 404, absent de la liste (OP-N391)                      | même fichier, « ni lecture, ni liste… »                 |
| Rôle par bénéficiaire                                        | payout-roles, « liste figée », « un lot mixte exige les deux rôles »           | `MERCHANT` et `ORGANIZER` retirés (ADR-407) : refus à tous                      | payout-roles, « OPERATOR_ADMIN seul », « plus payable » |
| Export d'un lot (FR-011)                                     | payout-export, « CSV complet » (deux lignes commerçant forgées, 5 lignes)      | lot réel de 2 lignes ; noms à neutraliser posés sur la plateforme, deux exports | même intitulé                                           |
| Commerçant non exportable                                    | payout-export, « OPERATOR_ADMIN seul : 403 » puis deux rôles : 200             | 403 pour les deux                                                               | payout-export, « un lot qui porterait un commerçant… »  |
| Volume de l'export (NFR-002)                                 | payout-export, 499 commerçants forgés, deux rôles                              | 499 parties plateforme passagères, `OPERATOR_ADMIN`                             | même intitulé                                           |
| Isolement de l'organisateur d'un autre prestataire           | entitlements, « rôles : organisateur… »                                        | 404 → 403 : le rôle est refusé avant toute lecture                              | même intitulé                                           |
| Motif du refus `CL098`                                       | operator-payout, test 5                                                        | « en modèle plateforme » retiré du motif                                        | même intitulé                                           |
| Événement sans `funds_model` (ADR-428)                       | events, platform-reads : `funds_model` = `PLATFORM`                            | le champ est absent ; l'envoyer reste sans effet                                | mêmes intitulés                                         |
| Conversion en UV (ADR-313)                                   | topup-platform, « LEGACY : lignes figées » (3) et comparaison des deux modèles | règle disparue avec l'ancien modèle (ADR-407) ; crédit attendu écrit en clair   | topup-platform, « TOPUP : conversion »                  |
| `TOPUP_OTHER`                                                | topup-other, « LEGACY… refusé »                                                | règle disparue avec l'ancien modèle ; la base garde `CL093`                     | topup-other, « moyen inconnu ou montant nul »           |
| Frais PSP au festivalier et au prestataire                   | festival-builders, lignes sans conversion                                      | lignes de conversion ajoutées                                                   | mêmes intitulés                                         |
| Matrice des rôles                                            | x-roles, `LEGACY_ONLY` (plateforme non exigée)                                 | rôles réellement joués ; `confirmPayout` sur un versement réel                  | x-roles-matrix                                          |

Montage seul (le champ `fundsModel` quitte le contexte) : closing-builders, payout-platform,
registry, offline-spend.

#### Ajoutés

- payout-justification-retry : détail après un et deux échecs, prestataire et plateforme (ADR-431).
- payout-confirm, « rôle refusé (403) avant la validation du corps ».
- configuration-action, « suspension refusée aux deux rôles » (OP-N392, ADR-432).

#### Mutations vérifiées

Chacune retire le contrôle, constate l'échec, puis restaure (comparaison avec la sauvegarde) :
lecture de la vue de détail ; retrait de `ORGANIZER_ADMIN` ; refus du prestataire par
`PayoutConfirmGuard` ; refus d'un bénéficiaire non payable ; contrôle du titulaire plateforme
(OP-N392).

#### Retour de relecture (cycle 1)

- `scenario/closing-journey` : le justificatif du versement refait attend les lignes de la
  transaction 36 (compte, partie, nature, montant) et un total égal au montant (ADR-431).
- `invariants-cloture/payment-data-exposure` : masquage IBAN et numéro lu par `OPERATOR_ADMIN` ;
  absence de la demande côté organisateur ajoutée (OP-N391).
- `occurrence-map-c` : `mission-mu-contract.json` ajouté par son nom aux figeages de contrat.
- `platform-reads` : les devises étrangères attendues suivent le périmètre de
  `platform_cash_position` (0147), et non plus `ledger.funds_model` ; rouge selon l'ordre des suites.
- `payouts.service.ts`, `if (absent)` de l'export : gardé. `missingRole` refuse lui-même un
  bénéficiaire non payable et rend le rôle manquant ; la garde reste le refus si le contrôle de
  portée change.

### Table de protection, lot WP10 (virement PSP)

Aucun test retiré ni affaibli. Attentes changées : des listes qui s'allongent avec les deux routes et les deux codes nouveaux.

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| La table SQLSTATE suit le contrat (§5.7) | `sqlstate-map.spec.ts`, « la table ne contient que les lignes du contrat » | `CL103` et `CL104` ajoutés (0148) | Même test |
| Isolement des routes du back-office (NFR-004 de 11b) | `backoffice-isolation.spec.ts`, garde d'effectif (82) | 84 : `requestPspSettlement`, `listPspSettlements` | Même test, cas `mission-mu.cases.ts` |
| Isolement des routes à `x-process` (bracelets) | `media-isolation.spec.ts`, balayage | Les deux routes du virement écartées (liste figée), prouvées ailleurs | `backoffice-isolation.spec.ts`, `x-roles-matrix.spec.ts` |
| Rôles déclarés = rôles admis (FR-003) | `x-roles-matrix.spec.ts` | Deux cas ajoutés | Même suite, `x-roles-cases/mission-mu.cases.ts` |

Cycle 2 (après relecture) : trois tests ajoutés, aucun changé. Mutations vérifiées, chacune fait rougir son seul test : liste sans
`r.target_id`, `PlatformApprovalGuard` sans contrôle du rôle, référence sans `normalize('NFC')`. `psp-settlement-concurrency` est
écartée de la passe parallèle et jouée en série dans la CI (`jest.config.cjs`, `ledger-tests.yml`).

### WP11 : back-office, modèle unique et virement PSP

`funds_model` sort du back-office. Les tests qui montaient un événement « ancien » ou l'organisateur maître de ses
versements sont réécrits. Les règles de rôle par nature de bénéficiaire ont disparu avec l'ancien modèle (ADR-407,
ADR-420) : le serveur (WP09) n'a plus qu'un rôle par opération.

`T` = `apps/back-office/test`.

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| Rôle selon le bénéficiaire (ancien modèle) | `T/ui/payouts/payout-coherence.test.tsx` (fichier entier : désactivations par rôle, « rôle non déterminable », lot mixte, demande de lot filtrée) | règle disparue avec l'ancien modèle (ADR-407, ADR-420) ; fichier supprimé | droits par opération : `T/ui/payouts/platform-model.test.tsx` |
| Bénéficiaire affiché par son nom, jamais par son identifiant | même fichier, « le bénéficiaire est affiché par son nom » | porté (refusé en relecture : aucun test ne le protégeait) | `platform-model`, « bénéficiaires nommés dans la liste, jamais par leur identifiant » |
| Qui a préparé le lot ne déclare pas l'échec | même fichier, « confirmation : … l'option est absente » | le prestataire ne saisit plus aucun résultat (plateforme seule) ; l'échec reste refusé à qui a validé | `platform-model`, « échec saisi sur un versement que j'ai validé : refuser puis ressaisir » et « saisir un résultat… la personne qui saisit ne valide pas » |
| Rôles de bénéficiaire recopiés de l'API | `T/ui/approvals/action-roles-drift.test.ts`, « les rôles de versement par nature de bénéficiaire… » | `payout-roles.ts` supprimé ; la table des actions reste comparée à l'API et au contrat | même fichier, test des actions |
| Lot demandé : 202 en attente, jamais un succès ; montant lu de la réponse, lien vers la demande | `T/ui/finance/payout-cash-actions.test.tsx`, « lot demandé : 202… » | montage organisateur retiré ; porté (la réponse du test diffère de la saisie) | `platform-model`, « demande du prestataire… » |
| Corps exact de la saisie payé / échoué | idem, « confirmation : corps exact » | saisie par la plateforme | `platform-model`, « saisir un résultat… » et « saisir un échec : le corps porte le motif seul » |
| Saisie 409 expliquée | idem, « confirmation : 409 expliqué » | la fenêtre se ferme, message et liste relue (modèle unique) | `platform-model`, « saisir un résultat déjà saisi (409)… » |
| Export du lot, sans corps | idem, « export lancé » | porté, `OPERATOR_ADMIN` | `platform-model`, « export du lot : un seul fetch… » |
| Droits lus sur toutes les pages | idem, « droits sur plusieurs pages » | déjà couvert | `review-fixes`, « droits sur plus d'une page » |
| Rôle du lot jugé filtre compris | idem, « filtre de statut : le rôle du lot… » | règle disparue (ADR-407) | aucun |
| Aucun style en ligne (CSP), onglet et fenêtre de lot | idem, « aucun style en ligne… » | porté | `platform-model`, « aucun style en ligne dans l'onglet… » et « … dans la fenêtre de demande de lot » |
| L'organisateur n'a pas de versements | `T/ui/finance/finance.test.tsx`, « voit les six onglets » | cinq onglets | même fichier, « voit cinq onglets, sans les versements » |
| Boutons de lot réservés | idem, « actions limitées au lot, à la confirmation et à l'export » | l'organisateur n'a plus ces actions (ADR-420) | `platform-model` (boutons par profil) |
| Libellés et états vides des versements | idem, bloc « versements et rapprochement » | montage `OPERATOR_ADMIN` au lieu d'`ORGANIZER_ADMIN`, attentes inchangées | même bloc |
| Lien direct `?tab=payouts` sans appel | `T/ui/payouts/finance-tabs.test.tsx`, « PLATFORM : … » (2) | « accès refusé » au lieu de l'explication ; toujours aucun appel | même fichier, « lien direct ?tab=payouts : accès refusé… » |
| Événement ancien inchangé | idem, « LEGACY : inchangé » ; `royalty-payout-link`, « événement ancien » | règle disparue avec l'ancien modèle (ADR-407) | aucun |
| Organisateur : ni versements ni droits, aucun appel | `platform-model`, même intitulé | le bandeau retiré ; on exige aucun bouton, aucun tableau, aucun appel | même test |
| La plateforme choisit un événement | `platform-model`, « …événement encaissé par la plateforme seulement » | le filtre par modèle n'existe plus | « …puis un de ses événements » |
| Redevance « J'ai payé » | `T/ui/royalty/royalty.test.tsx` (2 tests) | le versement lié est toujours exigé : montage et corps avec `payout_id` | mêmes tests |
| Entrée de menu ORG-18 | `T/ui/nav/nav-model.test.ts` | ORG-18 retirée (classée « manquant ») ; le cas « forbidden » porte sur ORG-19 ; 21 servis devient 20 | même fichier, « les versements de l'organisateur n'ont plus d'entrée » |
| Comptes d'inventaire | `screen-map` (78, 96), `context` (30 actions), `operations-list` et `operations-contract` (249), `field-inventory/wp14.json` | PLT-13 et `PSP_SETTLEMENT` ajoutés : 79, 97, 31, 251 ; entrée de l'onglet retiré ôtée | mêmes fichiers, `added-mu.ts`, `wpMU11.json` |

### WP12 : démonstration et activité simulée

Aucun test Jest ni pgTAP retiré, réécrit ou changé. Les attentes changées sont celles des outils de démonstration.

| Règle protégée (SPEC ou ADR)                          | Ancien contrôle                                                | Ce qui change                                                                                                                                       | Contrôle actuel                                                      |
| ----------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Modèle unique (ADR-407)                               | `seed-platform-demo.ts` refusait un grand livre non `PLATFORM` | colonne supprimée par WP13 ; le titulaire est contrôlé en base (`CL001`, WP02)                                                                      | `controles.sql`, titulaire du grand livre et de la banque ou des PSP |
| Générateur : jamais une autre base que la base dédiée | `generer.ts` exigeait le port 5435                             | port donné par `generer.sh` (défaut 5446, plus jamais 5435), base `cashless_demo` exigée ; un conteneur existant d'un autre port n'est pas remplacé | `generer.ts` (`ACTIVITE_PORT`), `generer.sh`                         |
| Grand livre sain en fin de génération                 | `controles.sql` affichait des nombres, sans échouer            | chaque contrôle échoue sur une faute ou sans ligne lue, code de sortie 1                                                                            | `controles.sql`                                                      |
| Virement PSP (ADR-429)                                | `generer.ts` l'écrivait par le moteur, sans personne           | demandé et approuvé par deux `PLATFORM_ADMIN`                                                                                                       | `generer.ts`, `seed-platform-demo.ts`, contrôle `psp_settlement`     |

### Protection des règles : lot WP13 (colonne `funds_model` supprimée, schéma consolidé)

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| Ancien modèle impossible (ADR-407, FR-002) | `tests_single_funds_model.sql`, « insertion refusée » et « mise à jour vers l'ancien modèle refusée » (`23514`, événement et grand livre) | la colonne n'existe plus : rien à contraindre | même fichier, « colonne funds_model absente », « le modèle ne s'écrit plus » (`42703`), « grand livre de l'ancien modèle (émis et tenu par l'organisateur) : refusé » (`CL001`) |
| Défaut `PLATFORM` (C-004) | même fichier, « inséré sans la colonne : PLATFORM » | règle disparue avec la colonne (ADR-407) | même fichier, « aucune table ni vue ne porte funds_model » |
| Titulaire de la banque et des PSP (ADR-313) | même fichier, parties 2 à 4 | inchangé | inchangé ; et `tests_single_funds_model_upgrade.sql`, « après 0149 : ... reste refusé » |
| Aucune fonction ne lit le modèle (FR-003) | `tests_single_model_functions.sql`, exception `event_funds_model_frozen` | exception retirée : attente plus stricte (`NULL`) | même fichier, « aucune fonction ne cite funds_model ni LEGACY » |
| Base de l'ancien modèle ni convertie ni modifiée (FR-005) | `tests_single_funds_model_upgrade.sql` | montage : colonnes et déclencheur de 0106 recréés dans la transaction | même fichier, mêmes attentes pour 0146, plus 6 cas pour 0149 |

Mutations (rouges constatés puis fichiers rétablis à l'identique) : 0149 absente ; 0149 sans levée de la RLS forcée,
sans le refus, sans le rétablissement de la RLS, avec retrait d'un contrôle du titulaire ; schéma consolidé avec une
table ou un droit de plus dans une migration, une ligne ajoutée, une ligne `REVOKE` retirée, fichier absent.

### Table de protection, lot WP14 (preuves de bout en bout)

Aucune attente d'un code de refus n'a changé.

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| Accès de la plateforme borné à `PSP_SETTLEMENT` (ADR-430) | `psp-settlements/psp-settlement-access`, « chaque autre action : réponse d'un identifiant inconnu… » | « aucune demande modifiée » se lit sur les demandes du prestataire visé, plus sur toute la table : une suite voisine écrit dans la même base. Les appels ne visent que ces demandes. Appels par paquets de 8, aucun cas retiré, nombre de cas vérifié | même test |
| Virement : autre rôle, une personne, solde (ADR-429) | `tests_psp_settlement`, parties 5 et 6, jouées par le superutilisateur | ajout des mêmes refus sous `cashless_app` | même suite, « cashless_app : … » |
| Deux personnes dans la table (ADR-429) | `tests_psp_settlement`, « auteur = valideur refusé par la table » | la ligne modèle est prise dans le grand livre du test : rouge à tort sur une base déjà remplie | même test |
| Titulaire de l'argent (ADR-407, ADR-313) | `tests_single_funds_model`, « changement de titulaire après coup » (propriétaire) | ajout des mêmes essais sous `cashless_app` | même suite, « cashless_app : changer le titulaire… » |

### Table de protection, lot WP16 (tests de l'API, part 3)

Chemins sous `apps/api/test/integration/`. Aucun test retiré ni passé en `skip`, aucun délai allongé, aucune attente `403`
ou `404` changée. Aucun code de production modifié.

#### Attentes changées

| Règle protégée (SPEC ou ADR) | Ancien test (fichier, intitulé) | Ce qui change | Test actuel (fichier, intitulé) |
|---|---|---|---|
| Une seule validation d'un lot ; une seule écriture (NFR-001) | invariants-cloture/concurrency, « 50 validations simultanées d'un même lot » | deux lignes `PLATFORM` et `LEGAL` au lieu de deux commerçants (ADR-418) | même intitulé |
| Un seul résultat par versement (invariant 3) | concurrency, « 50 résultats simultanés d'un même versement » | 50 saisies puis 50 validations par la plateforme (ADR-397) ; 49 validations en 409 au lieu de 50 réponses 200 | concurrency, « 50 saisies puis 50 validations d'un même versement … » |
| Une seule demande par clé d'idempotence | concurrency, « 50 rejeux de la même clé de demande » | demande reconnue au grand livre et au montant (le bénéficiaire est partagé) | même intitulé |
| Ni au-delà du droit, ni par son auteur (SC-002) | concurrency, « SC-002 … » | bénéficiaires `PLATFORM` et `LEGAL` alternés, 6 cas au lieu de 5 pour les couvrir | même intitulé |
| Le droit ne passe jamais sous zéro (invariant 2) | concurrency, « invariant 2 … » | le compte légal, sans titulaire, est aussi relu (ajout) | même intitulé |
| Correspondance comptable selon la date (FR-023) | statements/accounting-export, « chaque écriture reçoit les comptes de la version … » | couple `ORG_FPSP`/`TOPUP` au lieu de `PSP`/`TOPUP` (3 écritures au lieu de 6) : la plateforme tient les comptes PSP (ADR-313) ; ajout : aucune ligne `PSP` ni `BANK` dans l'export de l'organisateur | même intitulé |
| Aucune configuration au nom de la plateforme sans son administrateur (ADR-313, E5) | end-to-end/topup-journey, « 1. configuration … » (création 201 au nom du détenteur des fonds) | ce titulaire est la plateforme : 403 ajouté ; création, frais et activation à deux joués sur l'organisateur (201, 403/409, EXECUTED inchangés) ; choix LIVE (202) sur la configuration de la plateforme posée en amorçage | même intitulé |
| Numérotation des points ouverts | invariants-cloture/consignation, « le §16 existe et les OP sont numérotés … » | borne 386 portée à 388 (OP-N387, OP-N388 de la mission) | même intitulé |
| Refus d'une charge falsifiée (ADR-418) | platform-conversion/operator-payout, « 5. … » | le motif du refus est vérifié (ajout) | même intitulé |
| Export d'un lot réservé au rôle du lot | payouts/payout-export, « FR-011 : CSV complet … » | `OPERATOR_ADMIN` seul : 403 sur le lot forgé (ajout) | même intitulé |

#### Montages changés (attentes inchangées)

| Fichier | Changement |
|---|---|
| `statements/statements-world.ts` | numéros du scénario (T30 à T35 par les routes) ; versements joués par `scenario/payouts.ts` ; sert `party-statement`, `accounting-export`, `my-wallet-statement` |
| `invariants-cloture/isolation-9b.spec.ts`, `payment-data-exposure.spec.ts` | lignes `PLATFORM` et `LEGAL` au lieu de commerçants |
| `psp-configurations/psp-config-fixtures.ts` | suspension par un `UPDATE` simple, sans couper les déclencheurs |
| `statements/party-statement.spec.ts` | commentaire de tête (T1 à T41) |

#### Mutations (jouées sur `invariants-cloture/concurrency.spec.ts`, puis rétablies)

| Règle retirée | Test devenu rouge |
|---|---|
| Décision unique : contrôle `PENDING` de `decide_approval_request`, trigger `approval_request_guard` et contrainte `approval_request_result_executed` (les trois ; un ou deux ne suffisent pas à casser la règle) | 50 validations |
| Contrôle `INITIATED` de `validate_payout_result` | 50 saisies puis 50 validations |
| Clé d'idempotence rendue unique à chaque requête (`idempotency.repository.ts`) | 50 rejeux |
| Borne `CL055` de `create_payout_batch_core` | SC-002 et invariant 2 |
| Précontrôle du droit de l'API (`payout-action.ts`) | SC-002 |
| Auteur différent du valideur (fonctions et contrainte) | SC-002 |

#### Rouge laissé

`end-to-end/x-roles-matrix.spec.ts` : le serveur refuse `ORGANIZER_ADMIN` sur les droits, la liste et l'export des
versements, que le contrat de cette lane déclare encore. Avec le contrat de WP01 (essayé puis retiré), restent : les deux
opérations du virement PSP sans cas (WP10) et des rôles retirés du contrat que le serveur ne refuse pas avant la validation
du corps sur `requestPayoutBatch` et `confirmPayout` (WP09).

#### Batterie complète (25/12/2026, commit `c98cd5c8f`)

553 suites (552 au départ, plus `transverse/conforming-ledger`), 7 135 tests : 7 119 passés, 12 ignorés, 4 rouges. Aucun
`skip`, `only` ni délai ajouté. Passe parallèle (505 suites) en 4 parts, chacune sur sa base ; les 48 autres en série.

| Rouge | Constat |
|---|---|
| `x-roles-matrix` | attendu, décrit ci-dessus (WP01, WP09, WP10) |
| `claim-code-order` | délai de 5 s sous charge, échec connu ; rejouée seule : 18 tests verts |
| `payment-latency` (p95 910 ms) et `statement-latency` (1 677 ms) | rouges dans l'enchaînement des 12 suites de mesure sur une même base ; seules, sur base neuve, vertes deux fois, comme au départ |

Comparaison avec le départ (`feat/modele-unique`), deux passes alternées, p95 : paiement 68,3 et 67,2 ms au départ, 73,5 et
66,0 ms ici ; relevés 320 et 329 ms au départ, 315 et 332 ms ici. `snapshot-latency` et `device-latency` sont vertes.

Passerelle : 76 suites, 933 tests ; 7 délais de 5 s dépassés dans 5 suites, jouées en même temps que la batterie. Ces 5 suites
rejouées seules : 47 tests verts.

## Intitulés Jest disparus entre le départ et la mission

| Fichier | Intitulé disparu | Ligne |
|---|---|---|
| invariants-cloture/concurrency.spec.ts | NFR-001 : 50 résultats simultanés d’un même versement : un seul PAYOUT_CONFIRMED, un seul changement d’état (invariant 3) | WP16 |
| invariants-cloture/concurrency.spec.ts | SC-002 : au-delà du droit net, seul, par cumul de deux lots, après un FAILED recrédité, ou par son auteur : 100 % refusés, aucune écriture | WP16 |
| invariants-cloture/concurrency.spec.ts | invariant 2 : les versements INITIATED n’ont jamais fait passer un droit net sous zéro | WP16 |
| other-payments/gaps.spec.ts | liste vide | WP05 |
| other-payments/loss.spec.ts | achat d’un autre grand livre PLATFORM du même prestataire : 404 | WP05 |
| other-payments/loss.spec.ts | grand livre LEGACY : 409 | WP05 |
| payouts/entitlements.spec.ts | rôles : SUPERVISOR et CASHIER 403 ; grand livre d’un autre prestataire 404 | WP05 et WP09 |
| payouts/payout-batch.spec.ts | FR-010 : auteur = valideur refusé, aucune écriture ; SUPERVISOR et CASHIER : 403 | WP05 |
| payouts/payout-batch.spec.ts | rôle selon le bénéficiaire : ORGANIZER_ADMIN ne prépare pas un versement du prestataire, et inversement | WP05 |
| payouts/payout-batch.spec.ts | lot mixte : les deux rôles à la demande ; valideur du mauvais rôle : 403 avant la décision, demande PENDING (FR-013) | WP05 |
| payouts/payout-concurrency.spec.ts | NFR-001 : 50 résultats concurrents d’une ligne (clés distinctes) : un seul PAYOUT_CONFIRMED | WP05 |
| payouts/payout-confirm.spec.ts | décision 18 : FAILED refusé 403 au préparateur et au valideur du lot, rien d’écrit ; une troisième personne passe et devient le valideur de la transaction | WP05 |
| payouts/payout-confirm.spec.ts | décision 18 : la base refuse elle-même un FAILED du préparateur ou du valideur (CL041) ; CONFIRMED à une personne passe | WP05 |
| payouts/payout-guard-decision.spec.ts | FR-013 : approbation d’un lot mixte par une seule classe : 403, PENDING, rien écrit ; puis un détenteur des deux exécute la même demande | WP05 |
| payouts/payout-guard-decision.spec.ts | FR-014 : refus d’un lot mixte par une seule classe : 403, PENDING ; par un détenteur des deux : REJECTED | WP05 |
| payouts/payout-mixed-visibility.spec.ts | lecture seule : visible, mais ni décision, ni destination, ni export | WP09 |
| payouts/payout-schedule.spec.ts | SPEC §11.4 : organisateur sans accès en PLATFORM ; il lit en LEGACY | WP05 (organisateur) ; annexe ci-dessous (cas LEGACY) |
| payouts/payout-schedule.spec.ts | lecture : autre prestataire 404 ; plateforme refusée sur un grand livre LEGACY | WP05 (organisateur) ; annexe ci-dessous (cas LEGACY) |
| payouts/payout-schedule.spec.ts | OP-N237 : la plateforme lit le justificatif ; autre prestataire 404, LEGACY 403 | WP05 (organisateur) ; annexe ci-dessous (cas LEGACY) |
| payouts/payout-schedule.spec.ts | LEGACY inchangé : la plateforme ne confirme pas un versement LEGACY (403) | WP05 (organisateur) ; annexe ci-dessous (cas LEGACY) |
| payouts/payout-schedule.spec.ts | formes refusées (422), LEGACY refusé, plus que le solde refusé (409) | WP05 (organisateur) ; annexe ci-dessous (cas LEGACY) |
| platform-conversion/desk-debt.spec.ts | LEGACY : getDeskDebt à zéro (contrat), passage en créance refusé, conditions de SETTLING inchangées | WP05 |
| platform-conversion/operator-payout.spec.ts | 5. LEGACY : un versement à un commerçant fonctionne comme avant | WP05 et WP16 |
| platform-conversion/platform-reads.spec.ts | le grand livre naît PLATFORM, la plateforme émet ; funds_model et issuer ne se règlent pas | WP09 |
| platform-conversion/topup-conversion.spec.ts | même parcours sur un grand livre LEGACY : lignes d’avant, aucun C-CONVERSION | WP05 |
| topups/desk-topup-other.spec.ts | « Autre » : 409, rien d’écrit ni envoyé ; espèces inchangées | WP05 |
| scenario/api-config-replay.spec.ts | `T${expected.after_festival.after_tx + 1}-T${expected.after_closing.after_tx} : soldes de clôture exacts, CLOSED, LOCKED` | WP06 (versements T33 à T40) ; annexe (renommage) |
| scenario/api-config-replay.spec.ts | second rejeu des 48 commandes, grand livre verrouillé : 0 transaction et 0 ligne créées | WP06 (versements T33 à T40) ; annexe (renommage) |
| scenario/closing-journey.spec.ts | versements T33 à T40 : lots à deux personnes, export, résultats (un échec recrédité puis repris) | WP06 |
| scenario/closing-journey.spec.ts | versements T44 à T46 : droits restants de l’organisateur et du prestataire, relevé bancaire, CLOSED puis LOCKED | WP06 |
| scenario/closing-journey.spec.ts | soldes de clôture exacts, grand livre LOCKED, nombre de transactions justifié | WP06 |
| scenario/replay.spec.ts | `T${expected.after_festival.after_tx + 1}-T${expected.after_closing.after_tx} : soldes de clôture exacts, CLOSED, LOCKED` | WP06 (versements T33 à T40) ; annexe (renommage) |
| scenario/replay.spec.ts | second rejeu des 48 commandes, grand livre verrouillé : 0 transaction et 0 ligne créées | WP06 (versements T33 à T40) ; annexe (renommage) |
| unit/builders/festival/topup-other.spec.ts | LEGACY, moyen inconnu ou montant nul : refusé | WP09 |
| unit/builders/festival/topup-platform.spec.ts | PSP, frais payés par le prestataire | WP09 |
| unit/builders/festival/topup-platform.spec.ts | PSP, frais payés par le festivalier | WP09 |
| unit/builders/festival/topup-platform.spec.ts | espèces | WP09 |
| unit/payouts/payout-roles.spec.ts | un lot mixte exige les deux rôles ; chaque classe seule exige le sien | WP09 |
| server/bff/operations-contract.test.ts | compte exactement 249 opérations ; tout POST est sous garde, sauf la recherche | WP11 (comptes d’inventaire) |
| server/bff/operations-list.test.ts | registre = 24 + 27 du contrat + 22 de la 14d + 15 de la 14e + 31 de la 14f + 4 de la 14h + 16 de la 14i + 16 de la 14k + 18 de la 14m + 1 de la mission J + 1 du compte du personnel + 1 du dépôt de secret PSP + 16 de la mission K + 5 de la mission E + 1 de l’audit AU-1 + 1 de l’AU-2 + 3 de l’AU-5 + 2 de l’AU-3 + 27 du lot WP06 de l’AU + 3 du lot WP16 de l’AU (administrateurs du commerçant) + 1 du lot WP17 (version du catalogue) + 4 de la 14o + 7 de la RS, ni plus ni moins | WP11 (comptes d’inventaire) |
| server/bff/operations-list.test.ts | contrôle positif : une 250e opération fictive fait échouer l’égalité | WP11 (comptes d’inventaire) |
| ui/approvals/action-roles-drift.test.ts | les rôles de versement par nature de bénéficiaire sont ceux de l’API | WP11 |
| ui/approvals/context.test.tsx | 30 actions, chacune avec un texte fr et en d une phrase courte | WP11 (comptes d’inventaire) |
| ui/finance/finance.test.tsx | ORGANIZER_ADMIN voit les six onglets | WP11 |
| ui/finance/finance.test.tsx | actions limitées au lot, à la confirmation et à l’export (lecture seule levée, WP10) | WP11 |
| ui/finance/payout-cash-actions.test.tsx | lot demandé : 202 en bandeau d’attente, montant rendu, jamais de succès | WP11 |
| ui/finance/payout-cash-actions.test.tsx | confirmation : corps exact (payé) et (échoué) | WP11 |
| ui/finance/payout-cash-actions.test.tsx | confirmation : 409 expliqué | WP11 |
| ui/finance/payout-cash-actions.test.tsx | export lancé : fetch du lot, sans corps | WP11 |
| ui/finance/payout-cash-actions.test.tsx | droits sur plusieurs pages : le bénéficiaire de la page 2 est connu, le rôle jugé sur tout | WP11 |
| ui/finance/payout-cash-actions.test.tsx | filtre de statut : le rôle du lot se juge sur tous ses versements, filtrés ou non | WP11 |
| ui/finance/payout-cash-actions.test.tsx | aucun style en ligne dans l’onglet et la fenêtre de lot | WP11 |
| ui/nav/nav-model.test.ts | classement : 21 servis, OPE-12 seul partiel avec ses manques nommés | WP11 |
| ui/nav/screen-map.test.ts | contient les 78 écrans des maquettes, une fois chacun, et aucun autre écran de maquette | WP11 (comptes d’inventaire) |
| ui/nav/screen-map.test.ts | SC-004 : 6 écrans partiels sur 96, ORG-12 servi sur la route du personnel | WP11 (comptes d’inventaire) |
| ui/payouts/finance-tabs.test.tsx | PLATFORM : l’onglet Versements disparaît | WP11 |
| ui/payouts/finance-tabs.test.tsx | PLATFORM, lien direct ?tab=payouts : explication, aucun appel de versement | WP11 |
| ui/payouts/finance-tabs.test.tsx | LEGACY : inchangé | WP11 |
| ui/payouts/payout-coherence.test.tsx | OPERATOR_ADMIN : désactivé sur un commerçant avec la raison, actif sur prestataire et plateforme | WP11 |
| ui/payouts/payout-coherence.test.tsx | ORGANIZER_ADMIN : désactivé sur le prestataire et la plateforme, actif sur le commerçant | WP11 |
| ui/payouts/payout-coherence.test.tsx | bénéficiaire absent des droits : désactivé, « rôle non déterminable », identifiant en 8 caractères | WP11 |
| ui/payouts/payout-coherence.test.tsx | le bénéficiaire est affiché par son nom, plus par son identifiant entier | WP11 |
| ui/payouts/payout-coherence.test.tsx | lot mixte : l’export exige les deux rôles | WP11 |
| ui/payouts/payout-coherence.test.tsx | demande de lot : seuls les bénéficiaires dont le rôle est tenu sont proposés | WP11 |
| ui/payouts/payout-coherence.test.tsx | demande de lot : aucun bénéficiaire du rôle tenu, bouton désactivé avec la raison | WP11 |
| ui/payouts/payout-coherence.test.tsx | confirmation : qui a préparé le lot ne peut pas déclarer un échec (l’option est absente) | WP11 |
| ui/payouts/platform-model.test.tsx | écran de la plateforme : prestataire, puis événement encaissé par la plateforme seulement | WP11 |
| ui/royalty/royalty-payout-link.test.tsx | événement ancien : aucun versement demandé ni envoyé | WP11 |

### Annexe : les renommages et les cas sans ligne propre

- `payouts/payout-schedule`, « lecture : ... plateforme refusée sur un grand livre LEGACY » et « LEGACY inchangé : la
  plateforme ne confirme pas un versement LEGACY (403) » : règle disparue avec l'ancien modèle. Le refus 403 de la
  confirmation reste joué sur un versement inconnu (« confirmer un versement inconnu »), et le 404 d'un grand livre
  inconnu ou d'un autre prestataire dans « lecture : autre prestataire 404 ; grand livre inconnu 404 ».
- `scenario/replay` et `scenario/api-config-replay` : « soldes de clôture exacts, CLOSED, LOCKED » est coupé en deux
  tests (soldes avant versements ; versements puis soldes de clôture, `CLOSED`, `LOCKED`) ; « second rejeu des 48
  commandes » devient « des 35 commandes du moteur » : les versements sont écrits par la base et non plus par le
  moteur (WP06, « Comment les versements sont joués »).

Comparaison faite sur 81 fichiers de test modifiés : 831 intitulés au départ, 880 sur la mission.

## Assertions pgTAP disparues

Intitulés « ok N - ... » de chaque suite modifiée, joués au départ (57 suites) et sur la mission (62), puis comparés.

| Suite (préfixe `tests_`) | Départ, mission | Intitulés disparus | Ligne |
|---|---|---|---|
| `scenario_reference_test.sql` | 61, 84 | 17 (T30 à T46) | WP06 : ordre de clôture, versement unique, soldes |
| platform_ledger | 58, 26 | 32 (cas `LEGACY`, changement de modèle, contraintes sur `funds_model`) | WP03 (règle disparue, ADR-407) ; colonne supprimée par WP13 |
| platform_views_payout | 172, 162 | 10 (vues et versements `LEGACY`, modèle modifiable) | WP03 |
| desk_other_payment | 127, 120 | 7 (cas `LEGACY`) | WP03 |
| conversion_guard | 56, 51 | 5 (cas `LEGACY`) | WP03 |
| cash_close_by_method | 132, 128 | 4 (cas `LEGACY`) | WP03 |
| payout_schedule | 161, 158 | 4 (cas `LEGACY`, dont un intitulé raccourci) | WP03 |
| payouts | 126, 130 | 11 (bénéficiaires organisateur et commerçant) | WP03 (CL055, échec recrédité, lot plateforme et casse légale) |
| event_ledger | 86, 86 | 7 renommés (détenteur et banque à la plateforme, C-CONVERSION) | WP03, WP07 |
| psp_configurations | 165, 166 | 4 | WP03 (titulaire figé, plan de comptes), WP07 (corps figé) |
| refund_drops | 50, 50 | 2 renommés (27 et 28 comptes deviennent 28 et 29) | WP03 |
| cash_sessions, payment_rights, payments | inchangés | 1 chacun, renommé (détenteur du guichet ; vue de `0147` ; action `PSP_SETTLEMENT`) | intitulé allongé, attente plus large d'un objet de la mission (WP07, WP08) |
| 10a_rights | 78, 78 | aucun (batterie complète) | les 4 intitulés « rejeu » manquants de l'extraction viennent d'un rejeu de `roles.sql` concurrent (`tuple concurrently updated`) |

Aucune règle sans test n'a été trouvée. Les règles notées « aucun » test actuel (WP11) appartenaient à l'ancien modèle.

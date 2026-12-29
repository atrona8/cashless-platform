# Interfaces communes — mission AL

Fait foi sur les noms, codes et fichiers partagés entre lots. Un écart se signale à l'orchestrateur ; il ne se décide pas dans un lot.

## 1. Migrations

| Fichier | Lot | Contenu |
|---|---|---|
| `0150_identity_and_party_guards.sql` | WP03 | KYC (AL-049, 053, 054), parent d'une partie (AL-005), `CHECK` des actions (AL-014), émetteur du grand livre et retrait d'`event.issuer` (OP-N405) |
| `0151_views_security_invoker.sql` | WP04 | `vendor_public`, `edge_device_seq_acked` |
| `0152_fee_and_config_version.sql` | WP05 | version de configuration et règle de frais obligatoires |
| `0153_jurisdiction_and_psp_side.sql` | WP06 | date du profil, sens des comptes PSP |
| `0154_anomaly_resolution.sql` | WP07 | table, fonction d'écriture, formes d'`ADJUSTMENT` |
| `0155_vendor_pos_access.sql` | WP10 | habilitation, contrôles de session |
| `0156_operator_sms_policy.sql` | WP13 | réglage de la plateforme, droits du prestataire |
| `0157_rejected_webhook_body.sql` | WP14 | contenu refusé, plafond, purge |
| `0158_terminate_long_transactions.sql` | WP15 | fonction de coupure |
| `0159_tag_key_deletion_guard.sql` | WP12 | destruction d'une clé reportée tant qu'elle sert |
| `0160_activation_fee.sql` | WP20 | frais d'activation, si une migration est nécessaire |
| `0161_tag_key_single_operator.sql` | WP21 | une référence de clé, un seul prestataire |
| `0162_resolution_compensation.sql` | WP08 | compensation après le versement unique (ADR-444) |
| `0163_reversal_exact_mirror.sql` | WP22 | inverse exact exigé pour toute annulation (ADR-447) |
| `0164_payout_entry_guard.sql` | WP23 | écriture de versement liée à son ordre ; compte des versements en cours réservé (ADR-448) |

Aucune migration ne nomme un rôle `cashless_*` : les droits vont dans `post-roles.sql`, une section par lot. Un lot sans besoin de migration
le dit et rend son numéro. Codes `CLxxx` nouveaux : premier libre après le plus grand du dépôt, attribué par l'orchestrateur.

## 2. ADR et points ouverts (WP01)

| ADR | Objet | Point ouvert |
|---|---|---|
| ADR-433 | Écritures manuelles : deux `OPERATOR_ADMIN`, trois types d'anomalie, bornes, portefeuille débité pour la seule vente tardive | OP-N407 ; OP-N185 levé en partie |
| ADR-434 | Compte SMS du prestataire si la plateforme l'autorise ; modifie ADR-336 | OP-N408 ; OP-N307 levé |
| ADR-435 | Contenu des notifications refusées : 64 Ko, 30 jours, 1 000 lignes par jour et par compte | OP-N409 |
| ADR-436 | Coupure des transactions de plus de 60 s, rôles applicatifs seulement | OP-N410 |
| ADR-437 | iOS : pas de guichet de recharge (AL-062) ; numéro de pièce complet laissé hors de AL (AL-055) | — |
| ADR-438 | Casse destinée au prestataire partagée selon le contrat ; remplace la décision d'OP-N227 | — |
| ADR-439 | Destruction d'une clé programmée à 30 jours ; vues en `security_invoker` | — |
| — | Montants relus en `Number` (AL-052) | OP-N411 |
| ADR-441 | Frais d'activation sur le premier crédit payé | OP-N413 |
| ADR-442 | Une clé de bracelets, un seul prestataire | — |
| ADR-443 | Garde du profil : propriétaire des tables non visé | OP-N414 |

La PR #86 utilise déjà ADR-428 à 447 et OP-N387 à N401 pour d'autres sujets : `main` fait foi, elle sera renumérotée.

## 3. Résolution d'une anomalie (WP07, WP08)

- Table `anomaly_resolution` : anomalie (unique), demande (unique), écriture (unique), forme, montant, partie débitée, auteur, valideur.
- Formes : `SHORTFALL` (`ANOMALY_RESOLUTION`), `LATE_SALE` et `INDEMNITY` (`ADJUSTMENT`). Perte « Autre » (`0138`, `0145`) inchangée.
- `record_anomaly_resolution(p_anomaly, p_approval_request, p_transaction)`, `SECURITY DEFINER` : lit auteur et valideur dans la demande,
  exige deux personnes, l'anomalie ouverte, le grand livre et le montant de l'anomalie, les seuls comptes de la forme.
- `SHORTFALL` : montant restant dû en `S-ATTENTE` pour cette anomalie. `INDEMNITY` : partie de `anomaly.loss_bearer` ; `MERCHANT` sans
  défaut du logiciel : aucune écriture, anomalie close avec la décision. `LATE_SALE` : contrat en vigueur à la date de l'opération.
- Clé : `anomaly-resolution:<anomaly_id>` ; source `BACKOFFICE` ; `metadata {anomaly_id, approval_request_id, reason}`.
- `detail` de l'anomalie, écrit par WP07 au refus hors ligne : `merchant_id`, `pos_id`, `wallet_id`, `occurred_at`, lus en base.
- Module `apps/api/src/anomalies/resolution/`. Même personne : `403 FORBIDDEN`, demande toujours `PENDING`.

## 4. Habilitation (WP10)

- Table `vendor_pos_authorization` (vendeur, point de vente, auteur, date) ; colonne `vendor.pos_access` `ALL` (défaut) ou `SELECTED`.
- `vendor_allowed_at_pos(p_vendor, p_pos, p_at)`, appelée par `assert_vendor_session` et `assert_vendor_session_at`. Refus : `403 VENDOR_NOT_ALLOWED`.
- Un retrait garde son historique : la version hors ligne juge à l'heure d'ouverture de la session.

## 5. Fichiers partagés

| Fichier | Propriétaire | Autres lots (retouche hors carte, un seul à la fois) |
|---|---|---|
| `packages/ledger-sql/post-roles.sql`, `tests/tests_execute_grants.sql` | WP03 | WP04, WP07, WP10, WP13, WP14, WP15 dans cet ordre |
| `packages/ledger-sql/schema_consolide.sql` | WP19 | régénéré par chaque lot qui a une migration ; conflit : régénérer |
| `packages/contracts/**`, `tools/contract-stability/**` | WP02 | WP20, après accord du porteur sur le détail |
| `docs/SPECIFICATION.md`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md` | WP01 | WP19 |
| `apps/api/src/errors/sqlstate-map.ts`, `apps/api/src/audit/audit.service.ts`, `apps/api/src/app.module.ts` | WP08 | WP10, WP13, WP14 |
| `apps/api/src/config/config.ts` | WP12 | personne |
| `apps/back-office/src/server/bff/operations.ts`, catalogues de textes | WP09 | WP11, WP13, WP16 |

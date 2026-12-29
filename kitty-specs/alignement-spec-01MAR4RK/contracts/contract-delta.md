# Changements du contrat d'API — mission AL

Source : `packages/contracts/openapi.yaml`. Toute modification hors de cette liste est refusée par la CI (`contract-baseline.json`, C-002).
**Liste acceptée en entier par le porteur le 26/12/2026.**

## Rétrécissement (non rétrocompatible)

| # | Élément | Avant | Après | Effet pour un client |
|---|---|---|---|---|
| R1 | `createPaymentRequest.ttl_seconds` | 15 à 300, défaut 60 | 60 seulement (`minimum = maximum = 60`), facultatif | Un terminal qui envoie une autre valeur reçoit `422 VALIDATION_FAILED` ; ne plus envoyer le champ |

## Étiquettes (aucun effet sur les accès)

| # | Élément | Avant | Après |
|---|---|---|---|
| E1 | `receivePspWebhook`, `verifyWhatsAppWebhook`, `receiveWhatsAppWebhook` | `GATEWAY` | `PUBLIC` (la signature reste vérifiée) |
| E2 | `getDebitAuthority` | `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `GATEWAY` | sans `GATEWAY` (passerelle en V2) |
| E3 | `PlatformIdentitySettings.per_operator_sms_account` | « toujours `false` » | vrai quand la plateforme autorise les comptes des prestataires |

## Ajouts

| # | Élément | Contenu |
|---|---|---|
| A1 | `POST /anomalies/{anomaly_id}/resolution/approval-requests` (`requestAnomalyResolution`) | `OPERATOR_ADMIN`, reconnecté depuis moins de 300 s. Corps `{reason, software_fault?}`, **aucun montant**. Types admis : `OFFLINE_SHORTFALL` (action `ANOMALY_RESOLUTION`), `LATE_OFFLINE_SYNC` et `NON_COMPLIANT_OPERATION` (action `ADJUSTMENT`). `202` : demande `PENDING`, montant et partie débitée calculés, rien n'est écrit. Validée par un autre `OPERATOR_ADMIN` (`approveApprovalRequest`) |
| A2 | `Anomaly.resolvable`, `Anomaly.resolution` | Vrai si A1 l'admet ; demande en cours ou écriture produite : montant, partie débitée, auteur, valideur |
| A3 | `PUT /vendors/{vendor_id}/pos-access` (`setVendorPosAccess`) | `ORGANIZER_ADMIN`, `MERCHANT_ADMIN`. Corps `{access: ALL}` ou `{access: SELECTED, pos_ids: [1 à 100]}`. Remplace la liste entière |
| A4 | `Vendor.pos_access` | Même forme qu'A3 ; `ALL` par défaut |
| A5 | `TerminalVendorList` | `maxItems: 100` |
| A6 | `GET /operators/{operator_id}/events/{event_id}/statements/merchant-articles` (`getMerchantArticleStatement`) | Mêmes lecteurs que `getPartyStatement` pour un commerçant. Ventes, annulations et total par article et par taux, JSON ou CSV |
| A7 | `GET` et `PUT /platform/sms-policy` (`getPlatformSmsPolicy`, `setPlatformSmsPolicy`) | `PLATFORM_ADMIN` reconnecté. `sms_operator_choice` : `PLATFORM_ONLY` (défaut) ou `OPERATOR_CHOICE` |
| A8 | `getOperatorSmsAccount`, `setOperatorSmsAccount`, `setOperatorSmsAccountState`, `testOperatorSmsAccount` | **Droit ajouté** : `OPERATOR_ADMIN`, sur son propre prestataire, seulement si A7 vaut `OPERATOR_CHOICE` (sinon `403 FORBIDDEN`). Droits du `PLATFORM_ADMIN` inchangés |
| A9 | `OperatorSmsAccount.sms_mode` | `PLATFORM` ou `OWN`, lecture seule, déduit de l'état du compte |
| A10 | `createCashTopup`, `createDeskTopup` : réponse `media_activated` | Booléen facultatif, vrai si la recharge a activé le bracelet |

Précision du 26/12/2026 sur A10 : `createCashTopup` n'est plus au contrat (ADR-351) ; `media_activated` ne porte donc que sur la réponse de
`createDeskTopup`. Rien n'est ajouté à la liste acceptée.

Précisions du porteur du 28/12/2026 sur A6 (ADR-445) : deux champs de plus par ligne, `net_tax_amount` et `net_amount_excl_tax`, entiers en
unités mineures ou `null` (vente sans détail d'article) ; `PLATFORM_ADMIN` retiré des lecteurs de `getMerchantArticleStatement`, que le
serveur refuse déjà. WP16 porte ces deux changements dans `openapi.yaml`.

Ajout du porteur du 28/12/2026 (ADR-446) : réponse `503 SERVICE_UNAVAILABLE` avec `Retry-After` sur `getMerchantArticleStatement` et sur
`getPartyStatement` (`format=csv`), après 10 s d'attente. Aucun `ProblemCode` nouveau. Porté par WP16.

Codes de refus : tous existent déjà, aucun `ProblemCode` nouveau, sauf `TOPUP_BELOW_MINIMUM` (WP20, accepté par le porteur le
26/12/2026 avec les champs d'`activation-fee-delta.md`). `VENDOR_NOT_ALLOWED` (403), déjà au contrat, est enfin renvoyé.
Une règle de frais non appliquée est refusée en `422 VALIDATION_FAILED` ; les valeurs de l'énumération restent lisibles.

`info.version` reste `1.0.0` ; la version majeure reste à RV.

> **OBSOLÈTE, archivé le 21/12/2026.** La SPEC 2.0 cible est abandonnée (décision du porteur du 17/12/2026, D-003). La SPEC en vigueur est [`SPECIFICATION.md`](../SPECIFICATION.md). Ce qui en est gardé, porté par une mission ou abandonné : `audit-spec/18_D17_synthese/`, tri validé par le porteur (D-045). Ne pas lire pour implémenter.

# Changements prévus du produit — SPEC 2.0 reçue le 30/11/2026

| | |
|---|---|
| Objet | Ce qui change dans le produit selon la SPEC 2.0 envoyée en patchs le 30/11/2026, lu côté produit puis côté code. Synthèse de travail, **non normative** : le détail est dans la SPEC 2.0 et `CHANGEMENTS_2.0.md`, qui valent comme cible jusqu'à leur incorporation (§7.1). |
| Source | Branche `reconciliation/spec-2.0` (`4c76cc72`, PR #31 en brouillon) : `docs/CHANGEMENTS_2.0.md`, `docs/SPECIFICATION.md`, `docs/DECISIONS_ADR.md`. Base de la SPEC 2.0 : `main@4ea39d7` (23/11/2026). |
| Décisions | Produit : Fadel, du 24 au 30/11/2026 ; celles du 30/11 sont marquées **[30/11]**. Manière de faire (§7) : porteur, 01/12/2026. |
| Numéros d'ADR | Ceux de ce document sont les numéros **prévus** après renumérotation : numéro des patchs **+ 10** (§7.2). |
| État | Les parcours nouveaux de la 2.0 (app, « Autre », deux détenteurs, versements programmés) ne sont pas codés. Une partie de la SPEC 2.0 décrit en revanche ce que le dépôt fait déjà (lignes « Dépôt » de `CHANGEMENTS_2.0.md`). Rien de la SPEC 2.0 n'est fusionné dans `main`. |

## 1. En bref : les dix changements qui comptent

1. **Plus aucun remboursement de solde**, ni par le bracelet, ni par l'app, ni par aucun canal. Le solde non dépensé
   part en casse à la fin de l'événement, définitivement (ADR-302).
2. **Un portefeuille dans l'app festivalier**, chez le prestataire, valable pour tous ses organisateurs, avec son propre
   grand livre. Il ne peut être servi en production **qu'après l'avis écrit du juriste** (ADR-302).
3. **Le mode de l'app est réglé par pays** [30/11] : `NONE`, `MEDIA_TOPUP` (achat direct sur un bracelet),
   `MEDIA_TOPUP_QR` (achat direct et QR payé par le bracelet) ou `APP_WALLET`. Sans avis du juriste, seul `NONE` est
   permis (ADR-306).
4. **Deux détenteurs d'argent** : le prestataire encaisse l'app (PSP), le détenteur du guichet encaisse les espèces et
   le moyen « Autre ». Une **compensation** entre eux est faite au règlement (ADR-292, ADR-294, ADR-298).
5. **Le guichet ne lance plus de paiement PSP** : « Espèces » ou « Autre » seulement, toujours en ligne (ADR-292,
   ADR-293). `createDeskTopup` remplace `createCashTopup` [30/11].
6. **Un bracelet = un événement** [30/11] : un seul portefeuille par bracelet, réutilisation seulement par un lot
   `POOL` ; tout bracelet encore rattaché à l'événement est retiré au début du règlement (ADR-304, ADR-305).
7. **Activation au premier crédit payé** [30/11], qui doit couvrir les frais d'activation et la caution de mode C ;
   activation au guichet pour les lots à crédits offerts ou à caution de mode D (ADR-304, ADR-305).
8. **Versements préparés par le système** à date fixe (fin de l'événement + délai, 3 jours ouvrés par défaut), validés
   par **celui qui paie** [30/11] (ADR-295 à 297, ADR-306).
9. **Passerelle locale reportée en V2** [30/11] : code gardé, désactivé ; une coupure d'Internet du site arrête
   le guichet, le QR et l'app ; les stands continuent à vendre hors ligne dans leurs limites (ADR-304).
10. **La borne de recharge (`SELF_TOPUP_KIOSK`) est abandonnée** avant d'avoir été codée (ADR-302).

## 2. Ce qui disparaît

| Retrait | Remplacé par | ADR |
|---|---|---|
| Remboursement de solde (demandes, approbation, réclamation tardive, `WALLET_REFUND`, `LATE_CLAIM`, `refund_request`, numéro différent) | Casse définitive à la fin | 302 |
| Statut d'événement `REFUND_WINDOW`, `late_claims_until`, `check_late_claim`, `LATE_CHARGEBACK` | `SETTLING` → `CLOSED` | 302 |
| Espèces à rendre (`refund_cash_due`, `L-ESP-A-RENDRE`), recharge au-delà du plafond avec reliquat | Refus du dépassement | 302 (S3) |
| `CASH_DEPOSIT`, comptes `A-TRANSIT` et `A-BANQUE-*` | Compte unique `A-DETENTEUR-<titulaire>` | 302 (Q13) |
| Borne `SELF_TOPUP_KIOSK`, `kiosk_*`, code de maintenance | — | 302 |
| Plusieurs portefeuilles par bracelet (`attach_wallet`, `media_wallet`, politique `PERSONAL`) | Un bracelet = un événement | 304 [30/11] |
| `activation_modes` (`DESK`, `SELF_APP`, `FIRST_TOPUP`) | Activation au premier crédit ou au guichet | 304, 305 [30/11] |
| `identity_mode` (compte exigible) | Anonymat toujours permis, compte exigé pour l'app | 304 [30/11] |
| `wallet_scope` (sauf `EVENT`), `operator_fee_basis` (sauf `GROSS`), `breakage_destination = NONE`, `PER_REFUND`, `NET_OF_REFUNDS` | Valeurs uniques | 302, 305 |
| Choix des moyens PSP par événement (`event_psp_selection`, `setEventPspSelection`) | Moyens de l'app réglés une fois par le prestataire (`app_psp_selection`) | 303 |
| `psp_fee_bearer` | `customer_fee_mode` par moyen (`SURCHARGE` par défaut, `SERVICE_FEE`) | 305 [30/11] |
| État de caution `DUE` | Le premier crédit couvre frais et caution, sinon `CL068 FIRST_CREDIT_TOO_LOW` | 305 [30/11] |
| `app_wallet_enabled`, `APP_WALLET_DISABLED` | `customer_app_mode`, `APP_USE_NOT_ALLOWED` | 306 [30/11] |
| Lieux permanents | Hors V1, événements datés seulement | 304 [30/11] |

Le dépôt n'étant pas en production, les retraits se font **sans reprise de données** (SPEC 2.0 §14).

## 3. Ce qui change, par domaine

### 3.1 Argent et portefeuilles

- **Grand livre de l'app** (`ledger.kind = APP`, un par prestataire et par devise) : comptes `A-PSP-*`, `L-APP-<id>`,
  `L-LIAISON-<événement>` ; côté événement, `A-LIAISON-APP`. Nouvel invariant **G10** (`liaison_drift`).
- Nouveaux types : `APP_SPEND`, `APP_PURCHASE`, `APP_LOAD`, `LIAISON_SETTLEMENT` (écrits par paires,
  `post_linked_pair`), `TOPUP_OTHER`, `HOLDER_COMPENSATION`, `HOLDER_COMPENSATION_CONFIRMED`. `TOPUP`, `PSP_SETTLEMENT`
  et `CHARGEBACK` passent dans le grand livre de l'app.
- Invariant **G9** : position de chaque détenteur nulle et transit de compensation à zéro avant `CLOSED`.
- **Liaison réglée au seul début du règlement** [30/11], plus de règlement anticipé.
- **Arrêté mensuel** du grand livre de l'app [30/11] : redevance sur les frais du prestataire.
- **Achat direct sur un bracelet** (modes `MEDIA_TOPUP*`) [30/11] : `TOPUP` crédite la liaison de l'événement, lié à
  `APP_LOAD`. Paiement confirmé trop tard : `L-APP-A-REMBOURSER`, anomalie `APP_DIRECT_LATE_PAYMENT`, remboursement à
  la main hors système. Tout ce que l'écriture contrôlera est contrôlé **avant** de lancer le paiement.
- Achat dans l'app au-delà du plafond : crédité en entier avec l'anomalie `APP_TOPUP_OVER_LIMIT` [30/11].
- Compte de l'app avec un solde : **jamais anonymisé** [30/11].
- Plafonds du guichet : dépassement refusé. Le cas résiduel du rejeu de la passerelle disparaît avec elle
  (`CASH_TOPUP_OVER_LIMIT` retiré) [30/11].
- Nouveaux codes : `CL066` (réservé `TOPUP_OTHER` hors ligne), `CL067 APP_WALLET_SCOPE`, `CL068 FIRST_CREDIT_TOO_LOW` ;
  `CL024` et `CL057` retirés.

### 3.2 Bracelets, activation et caution

- Un bracelet = un événement ; retrait (`RETIRED`) de tout bracelet encore rattaché, au début du règlement, après la casse.
- Activation : au guichet (`activateMedia`) pour les lots à crédits offerts ou à caution de mode D ; sinon au premier
  crédit payé (`TOPUP_CASH`, `TOPUP_OTHER`, `APP_LOAD`), dans la même transaction. Le code imprimé rattache sans activer.
- Le compte rattaché avant activation est gardé par le bracelet (`media.claimed_customer_id`, colonne à créer).
- Caution au choix de l'organisateur (`deposit_policy`, figé après `DRAFT`) : rendue (mode D, espèces seulement), aucune,
  ou jamais rendue (modes C ou D). Mode C avec « rendue » interdit.
- **Pas de restitution sans caution rendue** [30/11] : le guichet de retour ne sert qu'aux cautions `REFUNDABLE` et aux
  lots `POOL`. Il reste ouvert en `CLOSING` et `RECONCILING`.
- `cash_refund_single_max` renommé `deposit_cash_return_single_max`.

### 3.3 Guichet et moyen « Autre »

- `createDeskTopup`, moyen `CASH` ou `OTHER` ; « Autre » : détail du moyen, preuve au-delà de 10 000, superviseur sur
  place au-delà de 50 000 (`other_payment_*_threshold`), photo effacée à 90 jours.
- Un compte par moyen « Autre » et par événement ; déclaration par moyen à la fermeture de caisse.
- Jamais hors ligne. Android seulement ; iOS en QR seulement.

### 3.4 App festivalier

- Une seule app, habillée, publiée par la plateforme ; cinq langues (fr, en, es, it, pt).
- **Code PIN de paiement** vérifié par le serveur (`X-Customer-Pin`), sans biométrie.
- QR payé par le portefeuille de l'app seulement (mode `APP_WALLET`) ou par le bracelet (`MEDIA_TOPUP_QR`).
- Envoi vers les seuls bracelets rattachés au compte du festivalier (pas de transfert entre festivaliers) ; un parent
  rattache d'abord les bracelets de ses enfants.
- Quatre messages WhatsApp ou SMS.
- L'organisateur restreint l'app par deux interrupteurs (`app_load_allowed`, `app_qr_allowed`) qui ne font que fermer,
  grisés quand le mode du pays les rend sans effet [30/11].

### 3.5 Paiement PSP

- Encaissement sur le compte PSP **du prestataire** ; configurations PSP du prestataire ; secrets PSP rattachés au
  prestataire.
- Moyens de l'app réglés une fois par le prestataire, par devise ; aucun choix par événement (le sponsoring est hors
  système).

### 3.6 Versements et compensation

- Versements préparés par le système : date = fin + délai (jamais avant `SETTLING`), calendrier par pays, cycle
  préparé → bloqué → validé → confirmé → échec, contestation vers le haut, export et IBAN chiffré.
- Réglages : `payout_delay` (défaut du profil du pays : **3 jours ouvrés** [30/11]), `payout_day_type`,
  `payout_confirmation_mode`, `upward_dispute_mode`, `internal_payout_destination`.
- **Celui qui paie valide** [30/11]. Exceptions : redevance validée par la plateforme ; versement d'un commerçant
  toujours validé par l'organisateur ; versement à soi-même écrit par le système. Détenteur `THIRD_PARTY` : le
  prestataire valide l'organisateur, l'organisateur valide les commerçants. Quand le prestataire détient l'argent du
  guichet, il paie les commerçants et l'organisateur valide (V4 = C).
- Compensation entre détenteurs : en deux temps par un compte de transit, un seul virement d'ordinaire.

### 3.7 Clôture d'événement

- Clôture par l'`ORGANIZER_ADMIN` ; passages en `SETTLING` et `CLOSED` **à deux** (`EVENT_SETTLE`, `EVENT_CLOSE`)
  [30/11].
- Rappels 1 h puis 6 h, puis quotidiens, escalade au prestataire après 3, par e-mail et notification du back-office
  [30/11].
- Contrôle `liaison_drift` avant clôture ; clôture avec solde restant pour le seul compte légal.

### 3.8 Personnel, droits et configuration

- Le commerçant est rattaché à l'organisateur (`party.parent_id`). L'organisateur seul crée commerçants, superviseurs
  et caissiers ; portée `EVENT` seule pour `SUPERVISOR` et `CASHIER` (Q1 = A, **réduction de droits**).
- Nouveau rôle `PERSONALIZER`, attribué par l'`OPERATOR_ADMIN`.
- Connexion du personnel (§3.3) : vendeur par `vendor-pin`, caissier par `createStaffSession`, superviseur par jeton ;
  `vendor_pin_mode` réglé par le `MERCHANT_ADMIN` (exception nommée, Q2).
- Jeton d'approbation sur place signé par le serveur d'identité via `createApprovalToken`.
- `WALLET_UNBLOCK` : deux `OPERATOR_ADMIN` [30/11]. Nouvelle action `OFFLINE_LIMITS_CHANGE`.
- Nouveaux réglages : `vendor_pin_mode`, `cashier_access_method` (défaut `IN_PERSON`), `staff_session_idle_minutes`
  (1 à 30), `staff_session_max_minutes` (60 à 720), `vendor_idle_minutes`, `enrollment_*_failures_per_hour`,
  `branding`, `app_listing`, `sms_operator_choice`, `sms_mode`, `customer_app_mode`.

### 3.9 Terminaux et affichage

- Enrôlement par l'`ORGANIZER_ADMIN`, code de 8 caractères ; `serial` unique par prestataire.
- Affichage en UV pour le solde et les paiements, en FCFA pour l'argent réel ; la base reste en XOF.
- Back-office en fr et en ; apps en cinq langues (`Accept-Language`).

## 4. Décisions du 30/11/2026

| # | Décision | ADR |
|---|---|---|
| P1 | Un bracelet = un événement | 304 |
| P2 | QR payé par le portefeuille de l'app seulement | 304 |
| P3 | Rattachement d'un bracelet approvisionné : confirmation au guichet gardée | 304 |
| P4 | Pas de restitution sans caution rendue | 304 |
| P5, P6 | Activation au premier crédit ; frais d'activation gardés, pris sur ce crédit | 304 |
| P7 | Lieux permanents hors V1 | 304 |
| P8 | Mode de l'app réglable par pays (quatre modes) | 306 |
| P9 | Anonymat toujours permis | 304 |
| P10 | Passerelle locale reportée en V2 | 304 |
| R1 | La SPEC passe au premier rang. **Modifié par le porteur le 01/12** : incorporation au fur et à mesure (§7.1) | 305 |
| R2, R5 | Activation au guichet pour crédits offerts et caution D | 305 |
| R3, R4 | Premier crédit trop petit refusé ; il couvre frais et caution C | 305 |
| R6 | Bracelet encore rattaché à l'événement retiré au début du règlement | 305 |
| R7 | Casse d'une restitution permise en `CLOSING` et `RECONCILING` | 305 |
| R8 | Achat dans l'app au-delà du plafond crédité avec anomalie | 305 |
| R9 | Pas de règlement anticipé de la liaison | 305 |
| R10 | `customer_fee_mode` par moyen, surcoût par défaut | 305 |
| R11 | Arrêté mensuel du grand livre de l'app avec redevance | 305 |
| R12 | Compte de l'app avec un solde jamais anonymisé | 305 |
| R13 | Clôture par l'organisateur, `SETTLING` et `CLOSED` à deux, rappels et escalade | 305 |
| Q-R1 | Rappels 1 h / 6 h / quotidiens, escalade après 3, e-mail et back-office | 306 |
| Q-R3 | `createDeskTopup` remplace `createCashTopup` | 306 |
| Q-R4 | Délai de versement par défaut : 3 jours ouvrés, dans le profil du pays | 306 |
| Q-R5, V3, V4 | Celui qui paie valide (avec exceptions) | 306 |
| V1, V2 | Deux interrupteurs de l'organisateur ; nom `customer_app_mode` | 306 |

## 5. Impact sur le code

### 5.1 Contrat (`openapi.yaml`)

- **À ajouter** : `createDeskTopup` ; PIN de paiement du festivalier (création, changement, réinitialisation,
  `X-Customer-Pin`) ; portefeuille de l'app (solde, historique, QR, envoi vers un bracelet) ; achat direct sur un
  bracelet ; `setAppPspSelection` (avec `customer_fee_mode`) ; versements préparés (validation, blocage, contestation,
  confirmation), calendriers par pays, compensation ; `closeCashSession` par moyen ; `activateVendor`,
  `changeVendorPin`, `unlockVendor`, `createStaffSession`, `resendCashierAccess`, `unlockCashier`,
  `createApprovalToken`, `listPublicEvents`, `resolveClaimCode`, route de recherche des bracelets au guichet ;
  approbations `EVENT_SETTLE`, `EVENT_CLOSE`, `OFFLINE_LIMITS_CHANGE` ; codes `FIRST_CREDIT_TOO_LOW`,
  `MEDIA_NOT_LINKED`, `APP_USE_NOT_ALLOWED`.
- **À retirer** : opérations de remboursement, `refund_cash_due`, `settle_balance` de `releaseMedia`,
  `setEventPspSelection`, `attach_wallet`, `activation_modes`, `identity_mode`, `createCashTopup`.
- **Gardées, marquées V2** : opérations de la passerelle.
- **Retraits autorisés** par le porteur le 01/12/2026, pour les opérations de cette liste (§7.3). Hors de cette liste, la
  consigne du 05/11 (contrat stable) reste valable.

### 5.2 Schéma et base

- La SPEC 2.0 prévoit ses migrations à partir de `0100`, mais `0100` à `0102` sont prises sur `main`. Elles continuent
  donc à partir du premier numéro libre au moment de chaque mission (`0103` à ce jour sur `main`).
- Ajouts (§14.3) : grand livre de l'app, transactions liées (`link_id`), positions des détenteurs,
  `media.claimed_customer_id`, `deposit_policy`, retrait au règlement, arrêté mensuel, versements programmés, PIN et
  messages du festivalier, achats « Autre », rappels de clôture.
- Retraits (§14.4) : voir §2 ci-dessus. Passerelle : objets gardés, inscription refusée par une garde en base.

### 5.3 Tests, scénario, protocole

- Suites pgTAP à aligner sur la 2.0 ; **scénario de référence à refaire** (`scenario_reference.json`, via les
  générateurs `gen_tests.py` et `gen_golden.py`, jamais les `.sql` générés).
- Tests de bout en bout des parcours 2.0 ; test du mode `NONE` ; passerelle hors des tests V1.
- `sync_protocol.md` à aligner (recharge espèces hors ligne retirée : §5.4, §7.5, §8, §11 cas 22 et 39).

## 6. Impact sur les missions

| Mission | Effet | Recommandation |
|---|---|---|
| 9a, remboursements ; 9c, rendu partiel en espèces (dans `main`) | Le remboursement de solde disparaît. La 9c est absente de la base de la SPEC 2.0 (23/11) : son rendu partiel n'y est ni repris ni écarté | Retirer la 9a et la 9c (retrait de la 9c décidé par le porteur le 01/12/2026) |
| 9b, versements, rapprochements, clôture (dans `main`) | Versements préparés par le système, compensation, clôture à deux, plus de `REFUND_WINDOW` | À refaire en partie |
| 11c, résolutions des anomalies d'argent (en pause) | Une grande partie porte sur les remboursements et les espèces dues, retirés | Ne pas reprendre en l'état ; refondre dans B et C |
| 12b-2, terminaux sur KMS (en cours) | Compatible. §2.3 de la SPEC 2.0 devra citer le droit de signer de l'API publique (écart C-006, OP-N213) | Continuer ; elle garde ADR-241 et ADR-242 |
| 8, passerelle, et 7, hors ligne (dans `main`) | Passerelle désactivée en V1 ; hors ligne des stands gardé | Mission A |
| 6, recharges et caisses ; 12b-1, adaptateurs PSP (dans `main`) | Guichet sans PSP ; configurations PSP du prestataire ; achats PSP dans l'app seulement | Adaptateurs gardés ; recharges et caisses à refaire en partie |
| 10a, 10b, 10c, app festivalier | PIN, modes par pays, envoi limité aux bracelets du compte | Recadrer avant toute suite |
| 11, 11b, 12, back-office et app terminal | Opérations retirées ou ajoutées, nouveaux écrans | Prévenir les équipes clientes avant chaque retrait |
| 13, recette | Preuve des tranches gardée ; scénarios 2.0 à ajouter | Mettre à jour après la dernière mission |

## 7. Décisions du porteur et points restants

### 7.1 Incorporation au fur et à mesure (01/12/2026)

**Décision** : la SPEC 2.0 est incorporée progressivement ; elle ne passe pas immédiatement au-dessus des tests et du
contrat. L'ordre de `CLAUDE.md` reste valable : tests exécutables > schéma, contrat, protocole > SPEC > `PRD.md`.

Ce qui en découle, **décidé par le porteur le 01/12/2026** (fichier cible séparé, ADR-307) :

- `docs/SPECIFICATION.md` reste la SPEC en vigueur ; la SPEC 2.0 entre dans le dépôt comme **cible**, dans un fichier
  séparé (`docs/SPECIFICATION-2.0-CIBLE.md`), sans valeur normative.
- Chaque mission reporte ses sections dans `SPECIFICATION.md` et aligne tests, schéma et contrat **dans la même
  mission**. Une section incorporée n'est donc jamais en contradiction avec eux.
- Les ADR de la 2.0 entrent au registre comme décisions acceptées, **sans effet avant l'incorporation** de leurs
  sections. Cela écarte aussi la règle 4 du §0.3 de la 2.0, qui les rendrait applicables dès leur acceptation.
- Un nouvel ADR consigne cette décision et modifie R1 (ADR-305, n° 295 dans les patchs).

### 7.2 La numérotation des ADR continue (01/12/2026)

**Décision** : la numérotation continue celle de `main`. Les ADR de `main` (jusqu'à 240) et ADR-241 et 242 (12b-2) ne bougent
pas. Ceux des patchs, 233 à 296, deviennent **243 à 306** : ajouter 10.

| Patchs | Prévu | Sujet |
|---|---|---|
| 233 à 280 | 243 à 290 | Réconciliation : app festivalier, terminaux, personnel |
| 281 | 291 | SPEC 2.0, §0 à §4 (Q1 à Q5) |
| 282 | 292 | Achats d'UV, app et guichet |
| 283 | 293 | Moyen « Autre » |
| 284 | 294 | Deux détenteurs et compensation |
| 285 | 295 | Versements programmés |
| 286 | 296 | Validation des versements |
| 287 | 297 | Contestation vers le haut |
| 288 | 298 | Comptes « Autre », `TOPUP_OTHER` |
| 289 | 299 | Caution en espèces (mode D) |
| 290 | 300 | Configurations PSP du prestataire |
| 291 | 301 | Remboursement par virement (remplacée) |
| 292 | 302 | Simplification : remboursements, borne, app |
| 293 | 303 | Moyens de paiement de l'app |
| 294 | 304 | Parcours simplifiés, passerelle en V2 |
| 295 | 305 | Revue de cohérence n° 5 |
| 296 | 306 | Modes de l'app par pays, versements, rappels |

ADR-307 est le premier numéro libre ensuite. La mission 11c cite elle aussi ADR-241 sur sa branche : si elle reprend,
elle prendra un numéro plus loin. La renumérotation reste **à exécuter** dans les patchs (`DECISIONS_ADR.md`,
`SPECIFICATION.md`, `CHANGEMENTS_2.0.md`, `adr_renumbering.yaml`) ; si un autre ADR entre avant, le décalage est recalculé.

### 7.3 Retraits du contrat autorisés (01/12/2026)

**Décision** : les retraits de la liste « À retirer » du §5.1 sont autorisés, par exception à la consigne du 05/11.
Chaque mission met à jour `contract-baseline.json` en citant cette décision. Les équipes clientes sont prévenues avant
la fusion. L'autorisation porte sur le contrat ; elle ne vaut pas accord sur les points de sécurité du §7.4.

### 7.4 Points de sécurité à soumettre avant d'être codés (règle du 13/10)

| Point de la SPEC 2.0 | Ce qui s'affaiblit | ADR |
|---|---|---|
| `CASH_DEPOSIT` à deux retiré, relevés des détenteurs non importés | Le dépôt des espèces en banque n'est plus suivi | 302 |
| `vendor_pin_mode` réglé par le commerçant seul, même en `LIVE` | Exception à la règle des deux personnes | 291 |
| Versement à soi-même et arrêté mensuel confirmés par le système | Pas de validation humaine | 305, 306 |
| Achat direct payé trop tard remboursé à la main, hors système | Mouvement hors du contrôle du système ; `ADJUSTMENT` à deux ensuite | 306 |
| Achat dans l'app au-delà du plafond crédité | Plafond dépassable en cas d'achats simultanés ; anomalie, à signaler au juriste | 305 |
| Compte exigible par l'organisateur retiré | Anonymat toujours permis | 304 |
| Compte de l'app avec un solde jamais anonymisé | Données personnelles gardées sans limite | 305 |

Liste relevée à la lecture ; chaque mission la complète à son plan.

### 7.5 Ce qui bloque encore

1. **Avis écrit du juriste** : sans lui, seul le mode `NONE` est permis. À demander aussi : la perte des UV non
   consommées (droit de la consommation), l'émetteur des UV de l'app, les plafonds comptés par portefeuille.
2. **Conflits de fusion de la PR #31** : à régler avec l'entrée de la SPEC 2.0 comme cible.
3. **Points ouverts de la SPEC 2.0** : réversibilité avec deux détenteurs (§6.5) ; délais de conservation (§17).

## 8. Comment ces changements seront faits

### 8.1 Étape 0 : préparation, documentation seulement

1. Renuméroter les ADR des patchs (§7.2) et faire entrer la SPEC 2.0 comme cible (§7.1).
2. Consigner les décisions du 01/12 (§7.1 à 7.3, retrait de la 9c) dans un ADR.
3. Reporter les missions A à I dans `PROMPTS-A-ENVOYER.md` et `PRD.md`, puis revalider OP-B3 et
   `ANALYSE-IMPACT-REGLEMENTAIRE.md`.

**Fait le 01/12/2026** (PR #31) : points 1 et 2 (ADR-307), point 3 pour `PROMPTS-A-ENVOYER.md` et `PRD.md` ;
analyse d'impact revalidée (`ANALYSE-IMPACT-REGLEMENTAIRE.md` §8) ; levée d'OP-B3 pour le code à confirmer par le porteur.

### 8.2 Méthode, identique pour chaque mission

1. **Cadrer** : `/spec-kitty.specify`, plan et lots, à partir des seules sections 2.0 de la mission. Les points du §7.4
   sont soumis au porteur à ce moment.
2. **Tester d'abord** : chaque règle entre par un test qui échoue. Les tests d'un domaine retiré partent avec son code.
3. **Coder** : migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés à la main
   (générateurs et `scenario_reference.json`). Le scénario de référence évolue à chaque mission.
4. **Aligner le contrat** : ajouts et retraits, `contract-baseline.json`, types générés, équipes clientes prévenues.
5. **Incorporer** : reporter les sections dans `SPECIFICATION.md`, dans la même PR.
6. **Relire et fusionner** : implémenteur et relecteur distincts par lot, accept, revue post-fusion, documentation.

### 8.3 Ordre proposé des missions

| # | Mission | Contenu | Dépend de |
|---|---|---|---|
| A | Passerelle reportée en V2 | Inscription refusée par une garde en base, autorité toujours `CENTRAL`, contrat marqué V2, `sync_protocol.md` aligné, hors des tests V1 | Étape 0 |
| B | Retrait des remboursements | Remboursements de solde, rendu partiel en espèces (9c), `REFUND_WINDOW`, réclamations tardives, espèces dues ; casse définitive | Étape 0 |
| C | Guichet et deux détenteurs | `createDeskTopup`, comptes « Autre », `A-DETENTEUR` à la place de `CASH_DEPOSIT`, `A-TRANSIT` et `A-BANQUE`, fermeture par moyen, positions et G9 | B |
| D | Bracelet, activation, caution | Un bracelet = un événement, retrait de `attach_wallet`, `activation_modes` et `identity_mode`, `CL068`, `deposit_policy`, retrait au règlement | B |
| E | Personnel et droits | Droits de l'organisateur, connexion du personnel, `createApprovalToken`, réglages | Étape 0 ; peut aller en parallèle |
| F | Versements et compensation | Versements préparés, calendriers, validation par celui qui paie, compensation | C |
| G | Clôture à deux et rappels | `EVENT_SETTLE`, `EVENT_CLOSE`, rappels, escalade, contrôles | F |
| H | Grand livre de l'app et modes par pays | Grand livre `APP`, liaison et G10, `customer_app_mode`, PSP du prestataire, arrêté mensuel, règlement de la liaison | C, D, F, G |
| I | App festivalier | PIN, QR, envoi et achat direct, langues, messages | H |

H et I peuvent être construites avant l'avis du juriste ; **aucun mode autre que `NONE` n'est ouvert en production sans
lui**. Le PSP n'est retiré du guichet (C) qu'en gardant ses adaptateurs pour H : entre les deux, aucun achat PSP n'est servi.

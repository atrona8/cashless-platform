# Research : mission C (guichet, moyen « Autre », fermeture par moyen)

Relevé du code du 11/12/2026 (sur `origin/main` `25c4c80a4`) et décisions du porteur (specify et plan). Format :
décision, raison, alternatives écartées.

## R-01 — Périmètre après la mission J
- **Décision** : `A-DETENTEUR-*`, `holder_position`, G9 et compensation hors mission ; modèle `PLATFORM` seul ;
  `LEGACY` inchangé (aucun achat « Autre » servi : CL078).
- **Raison** : ADR-313 les remplace pour tout grand livre ouvert après 0106 ; décision `DM-01M9K9MFB9FE6F3R14CFVF5XBD`.
- **Écartées** : les coder pour `LEGACY` (événements qui ne se créent plus, doubles chemins de clôture).

## R-02 — Écriture `TOPUP_OTHER`
- **Décision** : une transaction : débit `A-AUTRE-<moyen>` (montant), crédit `C-CONVERSION` ; débit `C-CONVERSION`,
  crédit `L-WAL-P`. Source `ONLINE` seule (garde de base). Rattachée à la session de caisse ouverte de l'auteur
  (`attach_cash_tx`, comme `TOPUP_CASH`). Plafonds par `check_wallet_limits` de `post_transaction` (CL008, CL009),
  sans découpage (ADR-309).
- **Raison** : mêmes gardes que `TOPUP_CASH` (garde de conversion de 0107 : `TOPUP_OTHER` ajouté aux trois listes
  `IN (...)`, au blocage CLOSING et à `journal_transaction_type_check`) ; `issuance_coverage` étendue.
- **Écartées** : passer par `TOPUP_CASH` avec un attribut (mélangerait espèces et « Autre » sur `A-CAISSE`).

## R-03 — Comptes « Autre »
- **Décision** : purpose `OTHER_PAYMENT`, codes `A-AUTRE-WAVE`, `A-AUTRE-OM`, `A-AUTRE-TPE`, `A-AUTRE-VIREMENT`,
  `A-AUTRE-DIVERS` (énumération du contrat `other_method` : `WAVE`, `ORANGE_MONEY`, `CARD_TPE`, `BANK_TRANSFER`,
  `OTHER`), titulaire `ledger_desk_holder`, `ASSET`, ni négatif ni chaud ; créés à la demande par
  `ensure_other_payment_account(ledger, method)` (`SECURITY DEFINER`) au premier achat ; `account_purpose_guard`
  interdit à `cashless_app` de créer un compte `OTHER_PAYMENT` directement.
- **Raison** : même patron qu'`A-CAISSE-<série>` créé par `open_cash_session` (0106) ; pas de reprise de données.
- **Écartées** : création à l'ouverture du grand livre (comptes vides inutiles ; grands livres déjà ouverts).

## R-04 — Preuve et seuils
- **Décision** : colonnes `event.other_payment_proof_threshold` (défaut 10 000) et
  `event.other_payment_supervisor_threshold` (défaut 50 000), réglées par `ORGANIZER_ADMIN`, plafonnées par les
  réglages `other_payment_proof_threshold_cap` et `other_payment_supervisor_threshold_cap` du prestataire (défauts
  10 000 et 50 000), sur le modèle `cash_refund_single_max` / `_cap` (`settings-catalog.ts:130,178`) ; CHECK de bornes
  en base, comparé au catalogue (`cascade.spec.ts`). Seuil inclus (montant ≤ seuil : rien d'exigé).
  Garde de base : `other_payment` refuse une ligne au-dessus du seuil de preuve sans preuve (CL079) et au-dessus du
  seuil du superviseur sans `approved_by` (CL080), seuils lus à l'heure de l'écriture.
- **Raison** : décision `DM-01M9KAD8QBQ6P26BRX0YACFWSB` ; défense en profondeur (la route ET la base refusent).
- **Écartées** : prestataire seul (choix du porteur) ; contrôle dans l'API seulement.

## R-05 — Jeton du superviseur
- **Décision** : `@RequiresOnsiteApproval({ operationId: 'createDeskTopup', role: 'SUPERVISOR', optional: true, scope:
  EVENT du terminal })` (modèle `release.controller.ts:58-62`) ; au-delà du seuil, la route refuse sans jeton
  (`APPROVAL_REQUIRED`) ; `callerUserId` = caissier, donc valideur distinct (`onsite-approval.ts:163`) ; usage unique
  (`approval_token_use`), 5 min, `act_hash` = méthode, chemin, corps canonique (montant, moyen, photo compris).
- **Raison** : mécanisme existant et éprouvé ; aucun droit nouveau.
- **Écartées** : opération `createApprovalToken` (n'existe pas, le jeton vient du fournisseur d'identité).

## R-06 — Photo : stockage, accès, effacement (écart de sécurité accepté)
- **Décision** : `receipt_photo` (table à part, `ciphertext bytea`, `kid`, `media_type`, `size_bytes`, `sha256` du
  clair, `purge_after`, `purged_at`) ; chiffrement AES-256-GCM par l'API, format `enc:v1:<kid>:…` d'`iban-vault.ts`,
  AAD `CASHLESS/RECEIPT/v1|<operator_id>|<other_payment_id>` ; `RECEIPT_KEYRING` / `RECEIPT_ACTIVE_KID` obligatoires
  en production (démarrage refusé sinon, test) ; JPEG ou PNG reconnus par leurs octets magiques, ≤ 2 Mio décodés,
  corps de la route ≤ 3 Mio ; lecture `getOtherPaymentReceipt` par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` de
  l'événement, audit `RECEIPT_VIEWED` à chaque lecture ; `purge_after` = rapprochement (ou perte confirmée) + 90 jours ;
  `purge_receipt_photos()` met `ciphertext` à NULL et date `purged_at`, appelée chaque jour par le processus de
  maintenance (patron `psp-event-purge.worker.ts`) ; jamais la photo dans un journal (filtre des journaux, test).
- **Raison** : décisions `DM-01M9KACSPWAK6D58NJFFC8YRGF` et `DM-01M9KAD17R70BH320981TVEEMS` ; S3 du projet en Object
  Lock COMPLIANCE (aucune suppression possible).
- **Écart accepté** : clé dans la configuration du processus (comme `IBAN_KEYRING`), **OP-N324**, ADR-352, levée par
  la mission d'hébergement (clé tenue par le KMS) ; test de borne : la photo n'est lisible que par les deux rôles.
- **Écartées** : S3 chiffré par KMS (nouveau service externe, production fermée jusqu'à un essai).

## R-07 — Photo d'un achat jamais rapproché
- **Décision** : sans rapprochement ni perte confirmée, `purge_after` reste NULL : la photo est gardée tant que l'écart
  est ouvert, et l'achat figure dans `listOtherPaymentGaps` ; **OP-N325** (durée maximale à fixer avec le juriste).
- **Raison** : effacer la preuve d'un écart non résolu ôterait le moyen de le résoudre.

## R-08 — Comptage et fermeture par moyen
- **Décision** : `countCashSession` reçoit `other_totals: [{ other_method, amount }]` du caissier (aveugle, vue `AGENT`
  sans théorique) ; table `cash_session_other_count` ; `closeCashSession` refuse (CL081) si un moyen utilisé dans la
  session n'a pas de déclaration au dernier comptage ; `CASH_CLOSE` : une transaction multi-lignes : `A-TRANSIT` +
  (compté + Σ déclarés), `A-CAISSE` − théorique, chaque `A-AUTRE-<moyen>` − total de la session sur ce compte, écart de
  chaque moyen au payeur `cash_diff_bearer` (`L-OPE-PERTES` ou `L-ORG-PERTES`, sens selon manque ou surplus) ; clé
  `cash-close:<session>` inchangée ; aucune écriture si tout est nul.
- **Raison** : SPEC §8.5 et §11.2 (déclaration par le caissier, fermeture par un superviseur qui n'a pas compté) ;
  écart plus strict à la réponse « contrat » (déclaration à la fermeture), consigné dans le plan.
- **Écartées** : une écriture par moyen (plusieurs clés d'idempotence, fermeture non atomique).

## R-09 — Dette du guichet et dépôt
- **Décision** : `desk_debt.outstanding` et `DESK_DEBT_OPEN` comptent aussi `A-AUTRE-%` ; `CASH_DEPOSIT` inchangé
  (A-BANQUE / A-TRANSIT, deux personnes, `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`) ; message du refus CL007 élargi
  (« dépôt supérieur à la dette arrêtée »).
- **Raison** : décision `DM-01M9K9MRC2437ZSY8FXRWRBFSP` ; aucun droit élargi.

## R-10 — Rapprochement et perte confirmée
- **Décision** : import et rapprochement existants (`importAccountStatement`, `matchStatementLine` : comptes `ASSET`
  hors `CASH_DESK`, unicité `(account_id, source, external_ref)`, ligne rapprochée une fois : CL043) ; lecture
  `listOtherPaymentGaps(ledger_id)` : `TOPUP_OTHER` non contre-passés sans ligne rapprochée ; action d'approbation
  `OTHER_PAYMENT_LOSS` (deux personnes, `ORGANIZER_ADMIN` ou `OPERATOR_ADMIN`) : `ADJUSTMENT` source `BACKOFFICE`,
  débit du payeur `cash_diff_bearer`, crédit `A-TRANSIT`, montant ≤ achat ; refusée si l'achat est rapproché, déjà
  passé en perte, ou si `A-TRANSIT` ne couvre plus le montant (dette déjà déposée : CL007).
- **Raison** : SPEC §11.3 ; décision `DM-01M9KADGB237T40QX8SC0RA4WK` point 5.
- **Écartées** : anomalie par achat (création d'anomalies sans événement déclencheur).

## R-11 — Changement en masse
- **Décision** : `occurrence_map.yaml` (renommage du code vivant, des tests, du contrat et des docs vivantes ;
  migrations, artefacts et passations historiques intouchés ; code généré régénéré) ; action d'audit `CASH_TOPUP`
  conservée ; passerelle renommée, `TOPUP_OTHER` jamais servi par elle (V2 fermée, CL070).
- **Raison** : décision `DM-01M9K9N1C7V2V3CK1S5DA5XDX3` ; retrait déclaré (ADR-307).

## R-12 — Codes d'erreur
- **Décision** : CL078 `OTHER_PAYMENT_NOT_ALLOWED` (grand livre `LEGACY`, source autre qu'`ONLINE`), CL079
  `OTHER_PAYMENT_PROOF_REQUIRED`, CL080 `APPROVAL_REQUIRED` (superviseur exigé), CL081 `OTHER_COUNT_MISSING` ;
  messages fr et en (`language.ts`, `satisfies`).
- **Raison** : CL001 à CL077 pris ; la collision `CL066` (OP-N219) ne concerne plus C (aucun code `OFFLINE_NOT_ALLOWED`
  nouveau : le refus hors ligne existant d'ADR-137 est réutilisé côté terminal, CL078 côté base).

## Chaîne d'approvisionnement
Aucune dépendance ajoutée, mise à jour ou retirée : contrôles de DIRECTIVE_051 sans objet ; pas d'escouade adverse
requise par ce motif. Les fichiers de chiffrement et de droits sont à faire relire par une personne (plan).

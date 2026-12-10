# Research: Back-office, écrans restants (14m)

Recherche du 10/12/2026, faite par trois relecteurs (lecture seule) et vérifiée par l'orchestrateur. Format :
décision, raison, alternatives.

## R1 — SUP-08 : mode d'annulation

- **Décision** : nouveau mode `SUPERVISOR_REQUEST` dans `assert_reversible` (signature à 7 paramètres,
  `p_request uuid DEFAULT NULL`) : demande `VALIDATED` visant la vente, décidée dans la même transaction par un
  `SUPERVISOR` de portée EVENT, terminal et vendeur identiques à ceux de la vente ; il lève les contrôles de délai et de
  session ouverte. Écriture par le moteur en source `ONLINE`, `approvedBy` = superviseur ; attribution par une fonction
  dédiée (`record_reversal_request_attribution`), car `record_sale_attribution` exige une session ouverte.
- **Raison** : aucun des trois modes existants (`VENDOR`, `SUPERVISOR_DEVICE`, `BACKOFFICE`) ne convient
  (`packages/ledger-sql/migrations/0033_payments.sql:341-508`) ; toutes les règles d'annulation restent en base.
- **Alternatives** : contrôle dans l'API seule (écarté : affaiblit la base) ; mode `BACKOFFICE` (impossible : le moteur
  exige un auteur distinct du valideur, `ledger-engine.service.ts:338-342`).
- **Garde** : réauthentification récente à la validation (DM `01M9EXA445NS1437Q9VD38E7YN`) ; portée EVENT seule (plus
  strict que `assert_reversible`, qui admet aussi ORGANIZER) ; refus automatique des demandes en attente quand
  l'événement quitte LIVE/CLOSING (déclencheur) ; nouvelle demande permise après un refus.
- **Modèle** : appels des stands de la 14i (`0112_stand_calls.sql`, `stand-calls.service.ts`).

## R2 — OPE-14 : portefeuille de l'app et déblocage

- **Décision** : un « portefeuille de l'app bloqué » est aujourd'hui un `wallet` d'un grand livre EVENT bloqué par une
  contestation (`psp_chargeback.wallet_blocked`, `unblocked_by_request IS NULL`). `unblock_wallet` (0042:99-148) est
  réécrite avec `psp_operator_admin` (0037:199-208) au lieu de `psp_organizer_admin` ; `WALLET_UNBLOCK_ROLE` passe à
  `OPERATOR_ADMIN` ; réauthentification sur la demande (renforcement). Lecture `listBlockedAppWallets` sans droit
  nouveau (`cashless_app` lit déjà `wallet`, `psp_chargeback`, `psp_topup`).
- **Raison** : SPEC 2.0 §3.4 et ADR-304 ; décision du porteur du 09/12/2026.
- **Alternatives** : changer `x-roles` seul (écarté : la base refuserait).
- **Point ouvert** : portefeuilles hors événement (grand livre de l'app) : arrivent avec la mission H.

## R3 — COM-08 : cadence, planification, envoi

- **Cycle** : `event_status` DRAFT, LIVE, CLOSING, RECONCILING, SETTLING, REFUND_WINDOW, CLOSED ; fin prévue =
  `event.ends_at` (nullable : aucun rappel LIVE tardif sans elle).
- **Décision de cadence** (spec, SPEC 2.0 S38) : rappel LIVE tardif à `ends_at` + 1 h, puis toutes les 6 h ; aux
  étapes suivantes, un rappel par jour tant que les conditions de l'étape suivante sont remplies ; date limite de
  synchronisation dépassée sans SETTLING : quotidien ; escalade unique par (événement, étape) au lieu du 4e rappel, les
  rappels à l'organisateur continuent ; arrêt quand l'étape est atteinte.
- **Planification** : la pile n'a ni `@nestjs/schedule` ni pg_cron (absents de `docs/08-pile-logicielle.md`) ; le
  mécanisme est `ProcessWorker` / `WorkerRegistry` (boucle de 5 s, `apps/api/src/processes/`). Étage base :
  travailleur `closing-reminders` dans le processus de maintenance, fonction `ops_issue_closing_reminders(p_now
  DEFAULT NULL)` (`FOR UPDATE SKIP LOCKED`, `ON CONFLICT DO NOTHING`, horloge de la base ; `p_now` admis seulement avec
  le faux d'horloge, refusé en production). Étage envoi : processus `notifier` (DM `01M9EXABEQ3YXAM8KMXB6S9DAR`), rôle
  `cashless_notifier` limité à `ops_claim_deliveries` / `ops_finish_delivery`, bail et 5 tentatives.
- **Conditions d'étape** : `event_transition_conditions` appelle `assert_tenant` (inutilisable hors tenant) : une
  fonction `ops_*` réutilise `closing_new_conditions` (0084).
- **E-mail** : `MailSender` ne sait envoyer que le mail d'essai ; ajout de `sendMessage({…, subject, text})` (même
  transport, même garde anti-SSRF, mot de passe effacé). Compte « actif » = mot de passe posé et dernier essai réussi.
- **Alternatives** : envoi depuis le processus public (écarté par le porteur : élargit `cashless_app`) ; planificateur
  tiers (écarté : hors pile).
- **Limite** : livraison au moins une fois (doublon possible après un plantage entre envoi et marquage) : point ouvert.

## R4 — PLT-09 : compte SMS

- **Décision** : table `operator_sms_account`, écrite par `PLATFORM_ADMIN` (`PlatformTx`, politique nominative pour
  `cashless_platform` dans `post-roles.sql`) ; secret scellé par `SMTP_KEYRING` avec une AAD distincte
  `CASHLESS/SMS/v1|<operator_id>` (nouveau `sms-vault.ts` sur le même noyau) ; fournisseurs en liste fermée avec URL
  fixe dans le code (aucune URL saisie : pas de surface SSRF) ; axios déjà dans la pile ; essai toujours vers le
  téléphone de la personne connectée, limite 5 essais / 10 min / prestataire tenue en base ; activer exige un essai
  réussi sur la version courante ; changer un champ désactive.
- **Fournisseur** : aucun fournisseur réel dans le dépôt ; faux refusé en production, adaptateur réel après choix du
  porteur (DM `01M9EXAJR2G0AJ43R5EP0WTKC4`) ; service externe `sms.operator` hors `PRODUCTION_ENABLED_SERVICES`.
- **Écarts à la SPEC** : la SPEC 2.0 (ADR-288) fait enregistrer le compte par le prestataire avec repli sur la
  plateforme, et ne prévoit pas le SMS pour les rappels (ADR-306) : ADR de la 14m qui modifie les deux.
- **Hors périmètre** : la chaîne OTP du festivalier reste distincte (ADR-288).

## R5 — COM-06 : lecture croisée de l'audit

- **Décision** : `GET /operators/{operator_id}/audit-events` (`PLATFORM_ADMIN`), lecture par `TenantTx.run(operator_id)`
  (RLS inchangée) et trace `AUDIT_READ_BY_PLATFORM` dans la même transaction, donc dans la chaîne du prestataire
  (`audit_log_chain` inchangé) ; motif obligatoire en en-tête `X-Audit-Reason` (10 à 500 caractères, encodé), hors URL ;
  `@RequireRecentAuth` ; une trace par page lue ; le prestataire voit « Plateforme » (DM `01M9EXAT1K2B0NP4XG9ETFQ31Z`).
- **Alternatives** : paramètre sur `/audit-events` (écarté : change une opération existante) ; fonction de base
  imposant la trace (écartée par le porteur ; limite consignée).
- **À vérifier au lot** : le relais du back-office transmet l'en-tête ; l'API ne journalise pas les en-têtes.

## R6 — ORG-12 : code d'activation

- **Constat** : l'API n'a aucun client d'administration Keycloak (`tools/keycloak/realm-cashless.json` :
  `serviceAccountsEnabled: false`) ; le PIN ne sert qu'avec `createStaffSession` (mission E).
- **Décision** : émission seule (DM `01M9EX9WSGANQ39G838PMAC0CB`) : `resendCashierAccess`, modèle
  `createDeviceEnrollmentCode` (route `transient`, HMAC-SHA256 à clé dédiée `CASHIER_CODE_HMAC_KEY` hors base, garde de
  démarrage), 8 chiffres par `crypto.randomInt`, 72 h, annulation du code précédent ; colonnes d'essais et d'usage
  présentes pour la mission E. Le PIN existant n'est pas retiré (aucun PIN de caissier n'existe aujourd'hui).
- **Alternatives** : activation + PIN en table de l'API (écart à ADR-286) ; session et client de service Keycloak
  (gros écart) : écartées par le porteur.

## R7 — PLT-01, ORG-15, MCH-07, MCH-08

- **PLT-01** : boucle de `TenantTx` par prestataire (DM `01M9EXB194X3HKFZEBQSK6RPWV`), modèle
  `platform-ledger.service.ts` ; redevance par `GROUP BY status, currency` sur `royalty_line` (déjà lue par la
  plateforme) ; plafond 200 prestataires, `truncated`.
- **ORG-15** : somme des soldes du compte `S-ATTENTE` du grand livre de l'événement (modèle
  `remaining-balances.service.ts`), portée par `scopesHeld`.
- **MCH-07** : `payout` filtré sur `beneficiary_id = merchant_id`, colonnes listées (jamais IBAN, MSISDN, auteurs).
- **MCH-08** : `role_assignment` MERCHANT_ADMIN actives du commerçant, `display_name` et `granted_at` seulement.
- **MCH-06** : aucun serveur (`getCatalog` et écritures ont déjà `MERCHANT_ADMIN`, `merchant_manages` rendu).

## R8 — Dépendances (DIRECTIVE_051)

Aucune dépendance ajoutée, retirée ni mise à jour. Réutilisées : nodemailer 10.6.4, axios 1.21.1 (lignes existantes de
`docs/08-pile-logicielle.md`). Écartés : `@nestjs/schedule`, pg-boss, BullMQ, pg_cron, SDK de fournisseur SMS (absents
de la pile). Aucune passe adversariale requise (aucune décision de dépendance).

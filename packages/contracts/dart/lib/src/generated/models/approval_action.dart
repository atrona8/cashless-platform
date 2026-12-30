// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Action d'une demande d'approbation (`approval_request.action`, liste fermée du schéma). Correspondance :.
/// `WAIVE_SEQ_GAP` → `waiveSeqGap` ; `DEVICE_JOURNAL_IMPORT` → `importDeviceJournal` ; `KYC_REVOCATION` →.
/// `revokeKycVerification` ;.
/// `FORCE_CENTRAL_AUTHORITY` → `requestDebitAuthorityChange` (`force = true`). `ANOMALY_RESOLUTION` et.
/// `ADJUSTMENT` → `requestAnomalyResolution` (demandeur et valideur `OPERATOR_ADMIN`, distincts ; ADR-433).
/// `REINSTATE_MEDIA`, `PAYOUT` : opérations.
/// du back-office à ajouter au contrat (SPECIFICATION §10.4), qui suivent le même flux.
/// Configuration (deux personnes du même rôle) : `EVENT_GO_LIVE` → `transitionEventStatus` (vers `LIVE`) ;.
/// `EVENT_SETTINGS_CHANGE` et `EVENT_OPERATOR_SETTINGS_CHANGE` → `updateEvent` (événement `LIVE`, réglages de.
/// l'organisateur ou du prestataire) ; `PARTICIPATION_CHANGE` → `createParticipation`, `updateParticipation`.
/// (événement `LIVE`) ; `FEE_RULE_CHANGE` → `createFeeRule`, `replaceFeeRule` (événement `LIVE`) ;.
/// `CONTRACT_VERSION` → `createOrganizerContractVersion`. Niveau plateforme (demande sans prestataire, décidée.
/// par un autre `PLATFORM_ADMIN`) : `PLATFORM_CONTRACT_VERSION` → `createPlatformContractVersion` ;.
/// `JURISDICTION_LIMITS_CHANGE` → `createJurisdictionProfileVersion` (plafond réglementaire modifié).
/// Bracelets : `TAG_KEY_CREATE` → `requestTagKey` ; `TAG_DEK_ROTATE` → `requestDekRotation` ; `TAG_KEY_RETIRE` →.
/// `requestTagKeyRetirement` ; `REINSTATE_MEDIA` → `requestMediaReinstatement`.
/// Recharges et caisses (deux personnes, auteur et valideur distincts) : `CASH_DEPOSIT` → `requestCashDeposit`.
/// (charge `{ledger_id, amount, bank_reference}`) ; `WALLET_UNBLOCK` → `requestWalletUnblock` (charge.
/// `{wallet_id}`) ; `PSP_CONFIGURATION` →.
/// `requestPspConfigurationChange` (charge composée par l'API : `{psp_configuration_id, version, status: ACTIVE, compliance_ref}`.
/// pour l'activation, `{psp_configuration_id, version, status: SUSPENDED}` pour la suspension ;.
/// `psp_configuration_id` est le `psp_config_id` du chemin) ; `EVENT_PSP_SELECTION` → `setEventPspSelection`.
/// (événement `LIVE`).
/// Paiements : `SALE_REVERSAL` → `reversePayment` (back-office, deux personnes, source `BACKOFFICE` ; demandée.
/// par un `SUPERVISOR` ou un `ORGANIZER_ADMIN` de l'événement de la vente, approuvée par une seconde personne).
/// Dette du guichet (ADR-313) : `DESK_DEBT_WRITEOFF` → `requestDeskDebtWriteoff` (demandeur et valideur.
/// `PLATFORM_ADMIN`, distincts ; écrit `DESK_DEBT_TO_OPERATOR`).
/// Achats « Autre » (ADR-351) : `OTHER_PAYMENT_LOSS` → `requestOtherPaymentLoss` (charge.
/// `{other_payment_id, amount, reason}` ; deux personnes distinctes, `ORGANIZER_ADMIN` ou `OPERATOR_ADMIN` ;.
/// écrit `ADJUSTMENT`).
/// Pertes « Autre » (ADR-477) : `OTHER_PAYMENT_GROUP_LOSS` → `requestOtherPaymentGroupLoss` (écrit `ADJUSTMENT`) ;.
/// `OTHER_PAYMENT_LOSS_CANCELLATION` → `requestOtherPaymentLossCancellation` (écrit `REVERSAL`) ; mêmes rôles,.
/// deux personnes distinctes.
/// Virement d'un PSP vers la banque (ADR-429) : `PSP_SETTLEMENT` → `requestPspSettlement` (charge.
/// `{ledger_id, channel, amount, bank_reference}` ; demandeur et valideur `PLATFORM_ADMIN`, distincts : l'auteur.
/// reçoit `403 FORBIDDEN` et la demande reste `PENDING` ; réauthentification récente exigée,.
/// `401 REAUTH_REQUIRED` ; écrit `PSP_SETTLEMENT`).
/// Cible 2.0 (ADR-303, ADR-305 ; opérations à ajouter au contrat, SPECIFICATION 2.0 §3.4) : `APP_PSP_SELECTION` →.
/// `setAppPspSelection` (moyen de l'app du prestataire ; remplacera `EVENT_PSP_SELECTION`) ; `EVENT_SETTLE` et.
/// `EVENT_CLOSE` → `transitionEventStatus` (vers `SETTLING`, puis `CLOSED`) ; `OFFLINE_LIMITS_CHANGE` →.
/// `setOfflineCeiling`, `setOrganizerOfflinePolicy`, `setEventOfflinePolicy`.
///
@JsonEnum()
enum ApprovalAction {
  @JsonValue('ADJUSTMENT')
  adjustment('ADJUSTMENT'),
  @JsonValue('ANOMALY_RESOLUTION')
  anomalyResolution('ANOMALY_RESOLUTION'),
  @JsonValue('WAIVE_SEQ_GAP')
  waiveSeqGap('WAIVE_SEQ_GAP'),
  @JsonValue('FORCE_CENTRAL_AUTHORITY')
  forceCentralAuthority('FORCE_CENTRAL_AUTHORITY'),
  @JsonValue('REINSTATE_MEDIA')
  reinstateMedia('REINSTATE_MEDIA'),
  @JsonValue('PAYOUT')
  payout('PAYOUT'),
  @JsonValue('DEVICE_JOURNAL_IMPORT')
  deviceJournalImport('DEVICE_JOURNAL_IMPORT'),
  @JsonValue('KYC_REVOCATION')
  kycRevocation('KYC_REVOCATION'),
  @JsonValue('PSP_CONFIGURATION')
  pspConfiguration('PSP_CONFIGURATION'),
  @JsonValue('EVENT_PSP_SELECTION')
  eventPspSelection('EVENT_PSP_SELECTION'),
  @JsonValue('WALLET_UNBLOCK')
  walletUnblock('WALLET_UNBLOCK'),
  @JsonValue('CASH_DEPOSIT')
  cashDeposit('CASH_DEPOSIT'),
  @JsonValue('EVENT_GO_LIVE')
  eventGoLive('EVENT_GO_LIVE'),
  @JsonValue('EVENT_SETTINGS_CHANGE')
  eventSettingsChange('EVENT_SETTINGS_CHANGE'),
  @JsonValue('EVENT_OPERATOR_SETTINGS_CHANGE')
  eventOperatorSettingsChange('EVENT_OPERATOR_SETTINGS_CHANGE'),
  @JsonValue('PARTICIPATION_CHANGE')
  participationChange('PARTICIPATION_CHANGE'),
  @JsonValue('FEE_RULE_CHANGE')
  feeRuleChange('FEE_RULE_CHANGE'),
  @JsonValue('CONTRACT_VERSION')
  contractVersion('CONTRACT_VERSION'),
  @JsonValue('PLATFORM_CONTRACT_VERSION')
  platformContractVersion('PLATFORM_CONTRACT_VERSION'),
  @JsonValue('JURISDICTION_LIMITS_CHANGE')
  jurisdictionLimitsChange('JURISDICTION_LIMITS_CHANGE'),
  @JsonValue('TAG_KEY_CREATE')
  tagKeyCreate('TAG_KEY_CREATE'),
  @JsonValue('TAG_DEK_ROTATE')
  tagDekRotate('TAG_DEK_ROTATE'),
  @JsonValue('TAG_KEY_RETIRE')
  tagKeyRetire('TAG_KEY_RETIRE'),
  @JsonValue('SALE_REVERSAL')
  saleReversal('SALE_REVERSAL'),
  @JsonValue('DESK_DEBT_WRITEOFF')
  deskDebtWriteoff('DESK_DEBT_WRITEOFF'),
  @JsonValue('APP_PSP_SELECTION')
  appPspSelection('APP_PSP_SELECTION'),
  @JsonValue('EVENT_SETTLE')
  eventSettle('EVENT_SETTLE'),
  @JsonValue('EVENT_CLOSE')
  eventClose('EVENT_CLOSE'),
  @JsonValue('OFFLINE_LIMITS_CHANGE')
  offlineLimitsChange('OFFLINE_LIMITS_CHANGE'),
  @JsonValue('OTHER_PAYMENT_LOSS')
  otherPaymentLoss('OTHER_PAYMENT_LOSS'),
  @JsonValue('PSP_SETTLEMENT')
  pspSettlement('PSP_SETTLEMENT'),
  @JsonValue('OTHER_PAYMENT_GROUP_LOSS')
  otherPaymentGroupLoss('OTHER_PAYMENT_GROUP_LOSS'),
  @JsonValue('OTHER_PAYMENT_LOSS_CANCELLATION')
  otherPaymentLossCancellation('OTHER_PAYMENT_LOSS_CANCELLATION');

  const ApprovalAction(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}

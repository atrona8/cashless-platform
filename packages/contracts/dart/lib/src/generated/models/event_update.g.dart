// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_update.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EventUpdate _$EventUpdateFromJson(Map<String, dynamic> json) => EventUpdate(
  otherPaymentProofThreshold:
      (json['other_payment_proof_threshold'] as num?)?.toInt() ?? 10000,
  otherPaymentSupervisorThreshold:
      (json['other_payment_supervisor_threshold'] as num?)?.toInt() ?? 50000,
  name: json['name'] as String?,
  startsAt: json['starts_at'] == null
      ? null
      : DateTime.parse(json['starts_at'] as String),
  endsAt: json['ends_at'] == null
      ? null
      : DateTime.parse(json['ends_at'] as String),
  jurisdictionId: json['jurisdiction_id'] as String?,
  contractId: json['contract_id'] as String?,
  fundsHolder: $enumDecodeNullable(_$FundsHolderEnumMap, json['funds_holder']),
  fundsHolderPartyId: json['funds_holder_party_id'] as String?,
  identityMode: $enumDecodeNullable(
    _$EventUpdateIdentityModeEnumMap,
    json['identity_mode'],
  ),
  activationModes: (json['activation_modes'] as List<dynamic>?)
      ?.map((e) => $enumDecode(_$EventUpdateActivationModesEnumMap, e))
      .toList(),
  lostMediaPolicy: $enumDecodeNullable(
    _$EventUpdateLostMediaPolicyEnumMap,
    json['lost_media_policy'],
  ),
  depositCashReturnSingleMax: (json['deposit_cash_return_single_max'] as num?)
      ?.toInt(),
  reversalWindowMinutes: (json['reversal_window_minutes'] as num?)?.toInt(),
  tapReplayWindowSeconds: (json['tap_replay_window_seconds'] as num?)?.toInt(),
  syncDeadlineHours: (json['sync_deadline_hours'] as num?)?.toInt(),
  cardTopupDailyMaxPerCard: (json['card_topup_daily_max_per_card'] as num?)
      ?.toInt(),
  cardAlertCardsPerWallet: (json['card_alert_cards_per_wallet'] as num?)
      ?.toInt(),
  onlineConnectTimeoutMs: (json['online_connect_timeout_ms'] as num?)?.toInt(),
  onlineTotalTimeoutMs: (json['online_total_timeout_ms'] as num?)?.toInt(),
  onlineRetries: (json['online_retries'] as num?)?.toInt(),
  pendingSyncSeconds: (json['pending_sync_seconds'] as num?)?.toInt(),
  reconcileSyncSeconds: (json['reconcile_sync_seconds'] as num?)?.toInt(),
  heartbeatSeconds: (json['heartbeat_seconds'] as num?)?.toInt(),
  localRetentionDays: (json['local_retention_days'] as num?)?.toInt(),
);

Map<String, dynamic> _$EventUpdateToJson(EventUpdate instance) =>
    <String, dynamic>{
      'name': instance.name,
      'starts_at': instance.startsAt?.toIso8601String(),
      'ends_at': instance.endsAt?.toIso8601String(),
      'jurisdiction_id': instance.jurisdictionId,
      'contract_id': instance.contractId,
      'funds_holder': instance.fundsHolder,
      'funds_holder_party_id': instance.fundsHolderPartyId,
      'identity_mode': instance.identityMode,
      'activation_modes': instance.activationModes,
      'lost_media_policy': instance.lostMediaPolicy,
      'deposit_cash_return_single_max': instance.depositCashReturnSingleMax,
      'other_payment_proof_threshold': instance.otherPaymentProofThreshold,
      'other_payment_supervisor_threshold':
          instance.otherPaymentSupervisorThreshold,
      'reversal_window_minutes': instance.reversalWindowMinutes,
      'tap_replay_window_seconds': instance.tapReplayWindowSeconds,
      'sync_deadline_hours': instance.syncDeadlineHours,
      'card_topup_daily_max_per_card': instance.cardTopupDailyMaxPerCard,
      'card_alert_cards_per_wallet': instance.cardAlertCardsPerWallet,
      'online_connect_timeout_ms': instance.onlineConnectTimeoutMs,
      'online_total_timeout_ms': instance.onlineTotalTimeoutMs,
      'online_retries': instance.onlineRetries,
      'pending_sync_seconds': instance.pendingSyncSeconds,
      'reconcile_sync_seconds': instance.reconcileSyncSeconds,
      'heartbeat_seconds': instance.heartbeatSeconds,
      'local_retention_days': instance.localRetentionDays,
    };

const _$FundsHolderEnumMap = {
  FundsHolder.organizer: 'ORGANIZER',
  FundsHolder.valueOperator: 'OPERATOR',
  FundsHolder.thirdParty: 'THIRD_PARTY',
};

const _$EventUpdateIdentityModeEnumMap = {
  EventUpdateIdentityMode.anonymousAllowed: 'ANONYMOUS_ALLOWED',
  EventUpdateIdentityMode.accountRequired: 'ACCOUNT_REQUIRED',
};

const _$EventUpdateActivationModesEnumMap = {
  EventUpdateActivationModes.desk: 'DESK',
  EventUpdateActivationModes.selfApp: 'SELF_APP',
  EventUpdateActivationModes.firstTopup: 'FIRST_TOPUP',
};

const _$EventUpdateLostMediaPolicyEnumMap = {
  EventUpdateLostMediaPolicy.endOfLife: 'END_OF_LIFE',
  EventUpdateLostMediaPolicy.reactivate: 'REACTIVATE',
};

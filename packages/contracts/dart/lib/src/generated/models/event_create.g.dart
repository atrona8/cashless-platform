// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EventCreate _$EventCreateFromJson(Map<String, dynamic> json) => EventCreate(
  organizerId: json['organizer_id'] as String,
  name: json['name'] as String,
  currency: json['currency'] as String,
  timezone: json['timezone'] as String,
  jurisdictionId: json['jurisdiction_id'] as String,
  fundsHolder: $enumDecode(_$FundsHolderEnumMap, json['funds_holder']),
  otherPaymentProofThreshold:
      (json['other_payment_proof_threshold'] as num?)?.toInt() ?? 10000,
  otherPaymentSupervisorThreshold:
      (json['other_payment_supervisor_threshold'] as num?)?.toInt() ?? 50000,
  startsAt: json['starts_at'] == null
      ? null
      : DateTime.parse(json['starts_at'] as String),
  endsAt: json['ends_at'] == null
      ? null
      : DateTime.parse(json['ends_at'] as String),
  contractId: json['contract_id'] as String?,
  fundsHolderPartyId: json['funds_holder_party_id'] as String?,
  identityMode: $enumDecodeNullable(
    _$EventCreateIdentityModeEnumMap,
    json['identity_mode'],
  ),
  activationModes: (json['activation_modes'] as List<dynamic>?)
      ?.map((e) => $enumDecode(_$EventCreateActivationModesEnumMap, e))
      .toList(),
  lostMediaPolicy: $enumDecodeNullable(
    _$EventCreateLostMediaPolicyEnumMap,
    json['lost_media_policy'],
  ),
  depositCashReturnSingleMax: (json['deposit_cash_return_single_max'] as num?)
      ?.toInt(),
  reversalWindowMinutes: (json['reversal_window_minutes'] as num?)?.toInt(),
);

Map<String, dynamic> _$EventCreateToJson(EventCreate instance) =>
    <String, dynamic>{
      'organizer_id': instance.organizerId,
      'name': instance.name,
      'currency': instance.currency,
      'timezone': instance.timezone,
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
    };

const _$FundsHolderEnumMap = {
  FundsHolder.organizer: 'ORGANIZER',
  FundsHolder.valueOperator: 'OPERATOR',
  FundsHolder.thirdParty: 'THIRD_PARTY',
};

const _$EventCreateIdentityModeEnumMap = {
  EventCreateIdentityMode.anonymousAllowed: 'ANONYMOUS_ALLOWED',
  EventCreateIdentityMode.accountRequired: 'ACCOUNT_REQUIRED',
};

const _$EventCreateActivationModesEnumMap = {
  EventCreateActivationModes.desk: 'DESK',
  EventCreateActivationModes.selfApp: 'SELF_APP',
  EventCreateActivationModes.firstTopup: 'FIRST_TOPUP',
};

const _$EventCreateLostMediaPolicyEnumMap = {
  EventCreateLostMediaPolicy.endOfLife: 'END_OF_LIFE',
  EventCreateLostMediaPolicy.reactivate: 'REACTIVATE',
};

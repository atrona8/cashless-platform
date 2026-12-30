// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_topup_correction_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskTopupCorrectionRequest _$DeskTopupCorrectionRequestFromJson(
  Map<String, dynamic> json,
) => DeskTopupCorrectionRequest(
  mode: $enumDecode(_$DeskTopupCorrectionRequestModeEnumMap, json['mode']),
  currency: json['currency'] as String,
  reason: $enumDecode(_$CashTopupCorrectionReasonEnumMap, json['reason']),
  cashSessionId: json['cash_session_id'] as String,
  occurredAt: DateTime.parse(json['occurred_at'] as String),
  correctedAmount: (json['corrected_amount'] as num?)?.toInt(),
  tapId: (json['tap_id'] as num?)?.toInt(),
  tap: json['tap'] == null
      ? null
      : TapInput.fromJson(json['tap'] as Map<String, dynamic>),
);

Map<String, dynamic> _$DeskTopupCorrectionRequestToJson(
  DeskTopupCorrectionRequest instance,
) => <String, dynamic>{
  'mode': instance.mode,
  'corrected_amount': instance.correctedAmount,
  'currency': instance.currency,
  'reason': instance.reason,
  'tap_id': instance.tapId,
  'tap': instance.tap,
  'cash_session_id': instance.cashSessionId,
  'occurred_at': instance.occurredAt.toIso8601String(),
};

const _$DeskTopupCorrectionRequestModeEnumMap = {
  DeskTopupCorrectionRequestMode.correct: 'CORRECT',
  DeskTopupCorrectionRequestMode.cancel: 'CANCEL',
};

const _$CashTopupCorrectionReasonEnumMap = {
  CashTopupCorrectionReason.amountError: 'AMOUNT_ERROR',
  CashTopupCorrectionReason.wrongMedia: 'WRONG_MEDIA',
  CashTopupCorrectionReason.cashNotReceived: 'CASH_NOT_RECEIVED',
};

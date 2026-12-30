// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'other_payment_group_loss_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OtherPaymentGroupLossRequest _$OtherPaymentGroupLossRequestFromJson(
  Map<String, dynamic> json,
) => OtherPaymentGroupLossRequest(
  cashSessionId: json['cash_session_id'] as String,
  otherMethod: $enumDecode(_$OtherMethodEnumMap, json['other_method']),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$OtherPaymentGroupLossRequestToJson(
  OtherPaymentGroupLossRequest instance,
) => <String, dynamic>{
  'cash_session_id': instance.cashSessionId,
  'other_method': instance.otherMethod,
  'reason': instance.reason,
};

const _$OtherMethodEnumMap = {
  OtherMethod.wave: 'WAVE',
  OtherMethod.orangeMoney: 'ORANGE_MONEY',
  OtherMethod.cardTpe: 'CARD_TPE',
  OtherMethod.bankTransfer: 'BANK_TRANSFER',
  OtherMethod.other: 'OTHER',
};

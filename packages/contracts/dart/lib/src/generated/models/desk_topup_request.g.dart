// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_topup_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskTopupRequest _$DeskTopupRequestFromJson(Map<String, dynamic> json) =>
    DeskTopupRequest(
      amount: (json['amount'] as num).toInt(),
      currency: json['currency'] as String,
      occurredAt: DateTime.parse(json['occurred_at'] as String),
      method: $enumDecode(_$DeskTopupRequestMethodEnumMap, json['method']),
      tapId: (json['tap_id'] as num?)?.toInt(),
      tap: json['tap'] == null
          ? null
          : TapInput.fromJson(json['tap'] as Map<String, dynamic>),
      otherMethod: $enumDecodeNullable(
        _$OtherMethodEnumMap,
        json['other_method'],
      ),
      proof: json['proof'] == null
          ? null
          : OtherPaymentProof.fromJson(json['proof'] as Map<String, dynamic>),
      cashTendered: (json['cash_tendered'] as num?)?.toInt(),
      cashSessionId: json['cash_session_id'] as String?,
    );

Map<String, dynamic> _$DeskTopupRequestToJson(DeskTopupRequest instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'currency': instance.currency,
      'occurred_at': instance.occurredAt.toIso8601String(),
      'tap_id': instance.tapId,
      'tap': instance.tap,
      'method': instance.method,
      'other_method': instance.otherMethod,
      'proof': instance.proof,
      'cash_tendered': instance.cashTendered,
      'cash_session_id': instance.cashSessionId,
    };

const _$DeskTopupRequestMethodEnumMap = {
  DeskTopupRequestMethod.cash: 'CASH',
  DeskTopupRequestMethod.other: 'OTHER',
};

const _$OtherMethodEnumMap = {
  OtherMethod.wave: 'WAVE',
  OtherMethod.orangeMoney: 'ORANGE_MONEY',
  OtherMethod.cardTpe: 'CARD_TPE',
  OtherMethod.bankTransfer: 'BANK_TRANSFER',
  OtherMethod.other: 'OTHER',
};

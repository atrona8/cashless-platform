// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'other_payment_gap.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OtherPaymentGap _$OtherPaymentGapFromJson(Map<String, dynamic> json) =>
    OtherPaymentGap(
      otherPaymentId: json['other_payment_id'] as String,
      ledgerId: json['ledger_id'] as String,
      txId: json['tx_id'] as String,
      otherMethod: $enumDecode(_$OtherMethodEnumMap, json['other_method']),
      amount: (json['amount'] as num).toInt(),
      createdAt: DateTime.parse(json['created_at'] as String),
      cashSessionId: json['cash_session_id'] as String?,
      lossMode: $enumDecodeNullable(
        _$OtherPaymentGapLossModeEnumMap,
        json['loss_mode'],
      ),
      lossMaxAmount: (json['loss_max_amount'] as num?)?.toInt(),
      remainingCount: (json['remaining_count'] as num?)?.toInt(),
    );

Map<String, dynamic> _$OtherPaymentGapToJson(OtherPaymentGap instance) =>
    <String, dynamic>{
      'other_payment_id': instance.otherPaymentId,
      'ledger_id': instance.ledgerId,
      'tx_id': instance.txId,
      'other_method': instance.otherMethod,
      'amount': instance.amount,
      'created_at': instance.createdAt.toIso8601String(),
      'cash_session_id': instance.cashSessionId,
      'loss_mode': instance.lossMode,
      'loss_max_amount': instance.lossMaxAmount,
      'remaining_count': instance.remainingCount,
    };

const _$OtherMethodEnumMap = {
  OtherMethod.wave: 'WAVE',
  OtherMethod.orangeMoney: 'ORANGE_MONEY',
  OtherMethod.cardTpe: 'CARD_TPE',
  OtherMethod.bankTransfer: 'BANK_TRANSFER',
  OtherMethod.other: 'OTHER',
};

const _$OtherPaymentGapLossModeEnumMap = {
  OtherPaymentGapLossMode.single: 'SINGLE',
  OtherPaymentGapLossMode.group: 'GROUP',
  OtherPaymentGapLossMode.none: 'NONE',
};

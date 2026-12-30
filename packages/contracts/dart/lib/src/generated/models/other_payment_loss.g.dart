// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'other_payment_loss.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OtherPaymentLoss _$OtherPaymentLossFromJson(Map<String, dynamic> json) =>
    OtherPaymentLoss(
      lossTransactionId: json['loss_transaction_id'] as String,
      kind: $enumDecode(_$OtherPaymentLossKindEnumMap, json['kind']),
      amount: (json['amount'] as num).toInt(),
      otherMethod: $enumDecode(_$OtherMethodEnumMap, json['other_method']),
      cashSessionId: json['cash_session_id'] as String?,
      reason: json['reason'] as String,
      createdAt: DateTime.parse(json['created_at'] as String),
      purchases: (json['purchases'] as List<dynamic>)
          .map((e) => Purchases.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OtherPaymentLossToJson(OtherPaymentLoss instance) =>
    <String, dynamic>{
      'loss_transaction_id': instance.lossTransactionId,
      'kind': instance.kind,
      'amount': instance.amount,
      'other_method': instance.otherMethod,
      'cash_session_id': instance.cashSessionId,
      'reason': instance.reason,
      'created_at': instance.createdAt.toIso8601String(),
      'purchases': instance.purchases,
    };

const _$OtherPaymentLossKindEnumMap = {
  OtherPaymentLossKind.single: 'SINGLE',
  OtherPaymentLossKind.group: 'GROUP',
};

const _$OtherMethodEnumMap = {
  OtherMethod.wave: 'WAVE',
  OtherMethod.orangeMoney: 'ORANGE_MONEY',
  OtherMethod.cardTpe: 'CARD_TPE',
  OtherMethod.bankTransfer: 'BANK_TRANSFER',
  OtherMethod.other: 'OTHER',
};

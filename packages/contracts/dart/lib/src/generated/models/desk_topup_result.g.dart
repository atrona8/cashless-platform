// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_topup_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskTopupResult _$DeskTopupResultFromJson(
  Map<String, dynamic> json,
) => DeskTopupResult(
  transactionId: json['transaction_id'] as String,
  idempotencyKey: json['idempotency_key'] as String,
  type: $enumDecode(_$TopupResultTypeEnumMap, json['type']),
  status: $enumDecode(_$TopupResultStatusEnumMap, json['status']),
  amount: (json['amount'] as num).toInt(),
  currency: json['currency'] as String,
  walletId: json['wallet_id'] as String,
  balanceAfter: Balance.fromJson(json['balance_after'] as Map<String, dynamic>),
  method: $enumDecode(_$DeskTopupResultMethodEnumMap, json['method']),
  cashSessionId: json['cash_session_id'] as String?,
  deposit: json['deposit'] == null
      ? null
      : DepositState.fromJson(json['deposit'] as Map<String, dynamic>),
  otherMethod: $enumDecodeNullable(_$OtherMethodEnumMap, json['other_method']),
  otherPaymentId: json['other_payment_id'] as String?,
  mediaActivated: json['media_activated'] as bool?,
  activationFee: (json['activation_fee'] as num?)?.toInt(),
);

Map<String, dynamic> _$DeskTopupResultToJson(DeskTopupResult instance) =>
    <String, dynamic>{
      'transaction_id': instance.transactionId,
      'idempotency_key': instance.idempotencyKey,
      'type': instance.type,
      'status': instance.status,
      'amount': instance.amount,
      'currency': instance.currency,
      'wallet_id': instance.walletId,
      'balance_after': instance.balanceAfter,
      'cash_session_id': instance.cashSessionId,
      'deposit': instance.deposit,
      'method': instance.method,
      'other_method': instance.otherMethod,
      'other_payment_id': instance.otherPaymentId,
      'media_activated': instance.mediaActivated,
      'activation_fee': instance.activationFee,
    };

const _$TopupResultTypeEnumMap = {
  TopupResultType.topupCash: 'TOPUP_CASH',
  TopupResultType.topup: 'TOPUP',
  TopupResultType.topupOther: 'TOPUP_OTHER',
};

const _$TopupResultStatusEnumMap = {TopupResultStatus.succeeded: 'SUCCEEDED'};

const _$DeskTopupResultMethodEnumMap = {
  DeskTopupResultMethod.cash: 'CASH',
  DeskTopupResultMethod.other: 'OTHER',
};

const _$OtherMethodEnumMap = {
  OtherMethod.wave: 'WAVE',
  OtherMethod.orangeMoney: 'ORANGE_MONEY',
  OtherMethod.cardTpe: 'CARD_TPE',
  OtherMethod.bankTransfer: 'BANK_TRANSFER',
  OtherMethod.other: 'OTHER',
};

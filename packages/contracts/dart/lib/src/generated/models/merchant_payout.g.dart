// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_payout.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantPayout _$MerchantPayoutFromJson(Map<String, dynamic> json) =>
    MerchantPayout(
      payoutId: json['payout_id'] as String,
      eventId: json['event_id'] as String,
      eventName: json['event_name'] as String,
      amount: (json['amount'] as num).toInt(),
      currency: json['currency'] as String,
      status: $enumDecode(_$MerchantPayoutStatusEnumMap, json['status']),
      method: $enumDecode(_$MerchantPayoutMethodEnumMap, json['method']),
      initiatedAt: DateTime.parse(json['initiated_at'] as String),
      confirmedAt: json['confirmed_at'] == null
          ? null
          : DateTime.parse(json['confirmed_at'] as String),
      externalReference: json['external_reference'] as String?,
    );

Map<String, dynamic> _$MerchantPayoutToJson(MerchantPayout instance) =>
    <String, dynamic>{
      'payout_id': instance.payoutId,
      'event_id': instance.eventId,
      'event_name': instance.eventName,
      'amount': instance.amount,
      'currency': instance.currency,
      'status': instance.status,
      'method': instance.method,
      'initiated_at': instance.initiatedAt.toIso8601String(),
      'confirmed_at': instance.confirmedAt?.toIso8601String(),
      'external_reference': instance.externalReference,
    };

const _$MerchantPayoutStatusEnumMap = {
  MerchantPayoutStatus.initiated: 'INITIATED',
  MerchantPayoutStatus.confirmed: 'CONFIRMED',
  MerchantPayoutStatus.failed: 'FAILED',
};

const _$MerchantPayoutMethodEnumMap = {
  MerchantPayoutMethod.bankTransfer: 'BANK_TRANSFER',
  MerchantPayoutMethod.wave: 'WAVE',
  MerchantPayoutMethod.orangeMoney: 'ORANGE_MONEY',
  MerchantPayoutMethod.cash: 'CASH',
};

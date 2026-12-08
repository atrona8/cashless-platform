// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'items2.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Items2 _$Items2FromJson(Map<String, dynamic> json) => Items2(
  anomalyId: json['anomaly_id'] as String,
  topupId: json['topup_id'] as String,
  eventId: json['event_id'] as String,
  method: $enumDecode(_$MethodEnumMap, json['method']),
  currency: json['currency'] as String,
  amount: (json['amount'] as num).toInt(),
  confirmedAt: DateTime.parse(json['confirmed_at'] as String),
  phoneMasked: json['phone_masked'] as String?,
  failureReason: json['failure_reason'] as String?,
);

Map<String, dynamic> _$Items2ToJson(Items2 instance) => <String, dynamic>{
  'anomaly_id': instance.anomalyId,
  'topup_id': instance.topupId,
  'event_id': instance.eventId,
  'method': instance.method,
  'currency': instance.currency,
  'amount': instance.amount,
  'confirmed_at': instance.confirmedAt.toIso8601String(),
  'phone_masked': instance.phoneMasked,
  'failure_reason': instance.failureReason,
};

const _$MethodEnumMap = {
  Method.wave: 'WAVE',
  Method.orangeMoney: 'ORANGE_MONEY',
  Method.card: 'CARD',
};

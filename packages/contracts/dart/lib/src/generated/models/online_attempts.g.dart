// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_attempts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineAttempts _$OnlineAttemptsFromJson(Map<String, dynamic> json) =>
    OnlineAttempts(
      method: $enumDecode(_$MethodEnumMap, json['method']),
      succeeded: (json['succeeded'] as num).toInt(),
      failed: (json['failed'] as num).toInt(),
      expired: (json['expired'] as num).toInt(),
      cancelled: (json['cancelled'] as num).toInt(),
      pending: (json['pending'] as num).toInt(),
    );

Map<String, dynamic> _$OnlineAttemptsToJson(OnlineAttempts instance) =>
    <String, dynamic>{
      'method': instance.method,
      'succeeded': instance.succeeded,
      'failed': instance.failed,
      'expired': instance.expired,
      'cancelled': instance.cancelled,
      'pending': instance.pending,
    };

const _$MethodEnumMap = {
  Method.wave: 'WAVE',
  Method.orangeMoney: 'ORANGE_MONEY',
  Method.card: 'CARD',
};

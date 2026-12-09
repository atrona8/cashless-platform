// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_event.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantEvent _$MerchantEventFromJson(Map<String, dynamic> json) =>
    MerchantEvent(
      eventId: json['event_id'] as String,
      participationId: json['participation_id'] as String,
      name: json['name'] as String,
      status: $enumDecode(_$EventStatusEnumMap, json['status']),
      startsAt: json['starts_at'] == null
          ? null
          : DateTime.parse(json['starts_at'] as String),
      endsAt: json['ends_at'] == null
          ? null
          : DateTime.parse(json['ends_at'] as String),
      timezone: json['timezone'] as String?,
    );

Map<String, dynamic> _$MerchantEventToJson(MerchantEvent instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'participation_id': instance.participationId,
      'name': instance.name,
      'status': instance.status,
      'starts_at': instance.startsAt?.toIso8601String(),
      'ends_at': instance.endsAt?.toIso8601String(),
      'timezone': instance.timezone,
    };

const _$EventStatusEnumMap = {
  EventStatus.draft: 'DRAFT',
  EventStatus.live: 'LIVE',
  EventStatus.closing: 'CLOSING',
  EventStatus.reconciling: 'RECONCILING',
  EventStatus.settling: 'SETTLING',
  EventStatus.closed: 'CLOSED',
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'by_event.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ByEvent _$ByEventFromJson(Map<String, dynamic> json) => ByEvent(
  eventId: json['event_id'] as String,
  name: json['name'] as String,
  status: $enumDecode(_$EventStatusEnumMap, json['status']),
  currency: json['currency'] as String,
  succeededAmount: (json['succeeded_amount'] as num).toInt(),
  pendingAmount: (json['pending_amount'] as num).toInt(),
);

Map<String, dynamic> _$ByEventToJson(ByEvent instance) => <String, dynamic>{
  'event_id': instance.eventId,
  'name': instance.name,
  'status': instance.status,
  'currency': instance.currency,
  'succeeded_amount': instance.succeededAmount,
  'pending_amount': instance.pendingAmount,
};

const _$EventStatusEnumMap = {
  EventStatus.draft: 'DRAFT',
  EventStatus.live: 'LIVE',
  EventStatus.closing: 'CLOSING',
  EventStatus.reconciling: 'RECONCILING',
  EventStatus.settling: 'SETTLING',
  EventStatus.closed: 'CLOSED',
};

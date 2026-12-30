// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_notification.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerNotification _$CustomerNotificationFromJson(
  Map<String, dynamic> json,
) => CustomerNotification(
  id: json['id'] as String,
  kind: $enumDecode(_$CustomerNotificationKindEnumMap, json['kind']),
  eventId: json['event_id'] as String,
  eventName: json['event_name'] as String,
  oldAmount: (json['old_amount'] as num).toInt(),
  newAmount: (json['new_amount'] as num?)?.toInt(),
  currency: json['currency'] as String,
  title: json['title'] as String,
  body: json['body'] as String,
  createdAt: DateTime.parse(json['created_at'] as String),
  readAt: json['read_at'] == null
      ? null
      : DateTime.parse(json['read_at'] as String),
);

Map<String, dynamic> _$CustomerNotificationToJson(
  CustomerNotification instance,
) => <String, dynamic>{
  'id': instance.id,
  'kind': instance.kind,
  'event_id': instance.eventId,
  'event_name': instance.eventName,
  'old_amount': instance.oldAmount,
  'new_amount': instance.newAmount,
  'currency': instance.currency,
  'title': instance.title,
  'body': instance.body,
  'created_at': instance.createdAt.toIso8601String(),
  'read_at': instance.readAt?.toIso8601String(),
};

const _$CustomerNotificationKindEnumMap = {
  CustomerNotificationKind.cashTopupCorrected: 'CASH_TOPUP_CORRECTED',
  CustomerNotificationKind.cashTopupCancelled: 'CASH_TOPUP_CANCELLED',
};

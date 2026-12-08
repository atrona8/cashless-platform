// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'live_events.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LiveEvents _$LiveEventsFromJson(Map<String, dynamic> json) => LiveEvents(
  eventId: json['event_id'] as String,
  name: json['name'] as String,
  organizerId: json['organizer_id'] as String,
  organizerName: json['organizer_name'] as String,
  endsAt: DateTime.parse(json['ends_at'] as String),
  currency: json['currency'] as String,
  topupsToday: (json['topups_today'] as num).toInt(),
  topupsTodayApp: (json['topups_today_app'] as num).toInt(),
  openAnomalies: (json['open_anomalies'] as num).toInt(),
);

Map<String, dynamic> _$LiveEventsToJson(LiveEvents instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'name': instance.name,
      'organizer_id': instance.organizerId,
      'organizer_name': instance.organizerName,
      'ends_at': instance.endsAt.toIso8601String(),
      'currency': instance.currency,
      'topups_today': instance.topupsToday,
      'topups_today_app': instance.topupsTodayApp,
      'open_anomalies': instance.openAnomalies,
    };

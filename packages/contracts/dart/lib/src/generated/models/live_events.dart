// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timestamp.dart';
import 'currency.dart';

part 'live_events.g.dart';

@JsonSerializable()
class LiveEvents {
  const LiveEvents({
    required this.eventId,
    required this.name,
    required this.organizerId,
    required this.organizerName,
    required this.endsAt,
    required this.currency,
    required this.topupsToday,
    required this.topupsTodayApp,
    required this.openAnomalies,
  });

  factory LiveEvents.fromJson(Map<String, Object?> json) =>
      _$LiveEventsFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  final String name;
  @JsonKey(name: 'organizer_id')
  final String organizerId;
  @JsonKey(name: 'organizer_name')
  final String organizerName;
  @JsonKey(name: 'ends_at')
  final Timestamp endsAt;
  final Currency currency;
  @JsonKey(name: 'topups_today')
  final int topupsToday;
  @JsonKey(name: 'topups_today_app')
  final int topupsTodayApp;
  @JsonKey(name: 'open_anomalies')
  final int openAnomalies;

  Map<String, Object?> toJson() => _$LiveEventsToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'kind.dart';

part 'alerts.g.dart';

@JsonSerializable()
class Alerts {
  const Alerts({
    required this.kind,
    required this.count,
    required this.eventId,
  });

  factory Alerts.fromJson(Map<String, Object?> json) => _$AlertsFromJson(json);

  final Kind kind;
  final int count;
  @JsonKey(name: 'event_id')
  final String? eventId;

  Map<String, Object?> toJson() => _$AlertsToJson(this);
}

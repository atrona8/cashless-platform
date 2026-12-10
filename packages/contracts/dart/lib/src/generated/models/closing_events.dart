// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'closing_events.g.dart';

@JsonSerializable()
class ClosingEvents {
  const ClosingEvents({required this.count});

  factory ClosingEvents.fromJson(Map<String, Object?> json) =>
      _$ClosingEventsFromJson(json);

  final int count;

  Map<String, Object?> toJson() => _$ClosingEventsToJson(this);
}

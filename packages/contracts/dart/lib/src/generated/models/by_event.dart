// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'event_status.dart';
import 'currency.dart';

part 'by_event.g.dart';

@JsonSerializable()
class ByEvent {
  const ByEvent({
    required this.eventId,
    required this.name,
    required this.status,
    required this.currency,
    required this.succeededAmount,
    required this.pendingAmount,
  });

  factory ByEvent.fromJson(Map<String, Object?> json) =>
      _$ByEventFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  final String name;
  final EventStatus status;
  final Currency currency;
  @JsonKey(name: 'succeeded_amount')
  final int succeededAmount;
  @JsonKey(name: 'pending_amount')
  final int pendingAmount;

  Map<String, Object?> toJson() => _$ByEventToJson(this);
}

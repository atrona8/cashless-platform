// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stand_call_outcome.dart';
import 'stand_call_reason.dart';
import 'stand_call_status.dart';

part 'stand_call.g.dart';

/// Appel d'un stand (back-office).
@JsonSerializable()
class StandCall {
  const StandCall({
    required this.callId,
    required this.eventId,
    required this.deviceId,
    required this.deviceSerial,
    required this.posId,
    required this.posName,
    required this.reason,
    required this.note,
    required this.status,
    required this.createdAt,
    required this.takenBy,
    required this.takenByName,
    required this.takenAt,
    required this.closedBy,
    required this.closedAt,
    required this.outcome,
  });

  factory StandCall.fromJson(Map<String, Object?> json) =>
      _$StandCallFromJson(json);

  @JsonKey(name: 'call_id')
  final String callId;
  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'device_id')
  final String deviceId;
  @JsonKey(name: 'device_serial')
  final String deviceSerial;
  @JsonKey(name: 'pos_id')
  final String posId;
  @JsonKey(name: 'pos_name')
  final String posName;
  final StandCallReason reason;
  final String? note;
  final StandCallStatus status;
  @JsonKey(name: 'created_at')
  final DateTime createdAt;
  @JsonKey(name: 'taken_by')
  final String? takenBy;
  @JsonKey(name: 'taken_by_name')
  final String? takenByName;
  @JsonKey(name: 'taken_at')
  final DateTime? takenAt;
  @JsonKey(name: 'closed_by')
  final String? closedBy;
  @JsonKey(name: 'closed_at')
  final DateTime? closedAt;
  final StandCallOutcome? outcome;

  Map<String, Object?> toJson() => _$StandCallToJson(this);
}

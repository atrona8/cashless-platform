// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stand_call_outcome.dart';
import 'stand_call_reason.dart';
import 'stand_call_status.dart';

part 'stand_call_device_view.g.dart';

/// Appel tel que le terminal le voit. Aucun identifiant de personne.
@JsonSerializable()
class StandCallDeviceView {
  const StandCallDeviceView({
    required this.callId,
    required this.status,
    required this.reason,
    required this.createdAt,
    required this.takenAt,
    required this.takenByName,
    required this.closedAt,
    required this.outcome,
  });

  factory StandCallDeviceView.fromJson(Map<String, Object?> json) =>
      _$StandCallDeviceViewFromJson(json);

  @JsonKey(name: 'call_id')
  final String callId;
  final StandCallStatus status;
  final StandCallReason reason;
  @JsonKey(name: 'created_at')
  final DateTime createdAt;
  @JsonKey(name: 'taken_at')
  final DateTime? takenAt;

  /// Nom du superviseur qui a pris l'appel (ADR-328).
  @JsonKey(name: 'taken_by_name')
  final String? takenByName;
  @JsonKey(name: 'closed_at')
  final DateTime? closedAt;
  final StandCallOutcome? outcome;

  Map<String, Object?> toJson() => _$StandCallDeviceViewToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'staff_notification_expected_step.dart';
import 'staff_notification_kind.dart';
import 'timestamp.dart';

part 'staff_notification.g.dart';

/// Notification de la personne connectée (COM-08). Aucun texte stocké.
@JsonSerializable()
class StaffNotification {
  const StaffNotification({
    required this.id,
    required this.kind,
    required this.eventId,
    required this.eventName,
    required this.expectedStep,
    required this.reminderNo,
    required this.remindersBeforeEscalation,
    required this.createdAt,
    required this.readAt,
  });

  factory StaffNotification.fromJson(Map<String, Object?> json) =>
      _$StaffNotificationFromJson(json);

  final String id;
  final StaffNotificationKind kind;
  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'event_name')
  final String eventName;
  @JsonKey(name: 'expected_step')
  final StaffNotificationExpectedStep expectedStep;
  @JsonKey(name: 'reminder_no')
  final int reminderNo;

  /// Nombre de rappels sans action avant l'escalade (3).
  @JsonKey(name: 'reminders_before_escalation')
  final int remindersBeforeEscalation;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;
  @JsonKey(name: 'read_at')
  final DateTime? readAt;

  Map<String, Object?> toJson() => _$StaffNotificationToJson(this);
}

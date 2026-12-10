// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'staff_notification.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StaffNotification _$StaffNotificationFromJson(Map<String, dynamic> json) =>
    StaffNotification(
      id: json['id'] as String,
      kind: $enumDecode(_$StaffNotificationKindEnumMap, json['kind']),
      eventId: json['event_id'] as String,
      eventName: json['event_name'] as String,
      expectedStep: $enumDecode(
        _$StaffNotificationExpectedStepEnumMap,
        json['expected_step'],
      ),
      reminderNo: (json['reminder_no'] as num).toInt(),
      remindersBeforeEscalation: (json['reminders_before_escalation'] as num)
          .toInt(),
      createdAt: DateTime.parse(json['created_at'] as String),
      readAt: json['read_at'] == null
          ? null
          : DateTime.parse(json['read_at'] as String),
    );

Map<String, dynamic> _$StaffNotificationToJson(StaffNotification instance) =>
    <String, dynamic>{
      'id': instance.id,
      'kind': instance.kind,
      'event_id': instance.eventId,
      'event_name': instance.eventName,
      'expected_step': instance.expectedStep,
      'reminder_no': instance.reminderNo,
      'reminders_before_escalation': instance.remindersBeforeEscalation,
      'created_at': instance.createdAt.toIso8601String(),
      'read_at': instance.readAt?.toIso8601String(),
    };

const _$StaffNotificationKindEnumMap = {
  StaffNotificationKind.closingReminder: 'CLOSING_REMINDER',
  StaffNotificationKind.closingEscalation: 'CLOSING_ESCALATION',
};

const _$StaffNotificationExpectedStepEnumMap = {
  StaffNotificationExpectedStep.closing: 'CLOSING',
  StaffNotificationExpectedStep.reconciling: 'RECONCILING',
  StaffNotificationExpectedStep.settling: 'SETTLING',
  StaffNotificationExpectedStep.closed: 'CLOSED',
};

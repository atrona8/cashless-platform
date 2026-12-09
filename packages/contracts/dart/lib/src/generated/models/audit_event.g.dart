// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'audit_event.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AuditEvent _$AuditEventFromJson(Map<String, dynamic> json) => AuditEvent(
  auditId: json['audit_id'] as String,
  occurredAt: DateTime.parse(json['occurred_at'] as String),
  actorId: json['actor_id'] as String?,
  actorRole: json['actor_role'] as String?,
  action: json['action'] as String,
  objectType: json['object_type'] as String?,
  objectId: json['object_id'] as String?,
  before: json['before'],
  after: json['after'],
  approverId: json['approver_id'] as String?,
  origin: json['origin'] as String?,
  requestId: json['request_id'] as String?,
);

Map<String, dynamic> _$AuditEventToJson(AuditEvent instance) =>
    <String, dynamic>{
      'audit_id': instance.auditId,
      'occurred_at': instance.occurredAt.toIso8601String(),
      'actor_id': instance.actorId,
      'actor_role': instance.actorRole,
      'action': instance.action,
      'object_type': instance.objectType,
      'object_id': instance.objectId,
      'before': instance.before,
      'after': instance.after,
      'approver_id': instance.approverId,
      'origin': instance.origin,
      'request_id': instance.requestId,
    };

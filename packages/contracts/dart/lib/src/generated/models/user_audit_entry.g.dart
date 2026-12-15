// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_audit_entry.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UserAuditEntry _$UserAuditEntryFromJson(Map<String, dynamic> json) =>
    UserAuditEntry(
      action: json['action'] as String,
      at: DateTime.parse(json['at'] as String),
      actorDisplayName: json['actor_display_name'] as String?,
    );

Map<String, dynamic> _$UserAuditEntryToJson(UserAuditEntry instance) =>
    <String, dynamic>{
      'action': instance.action,
      'at': instance.at.toIso8601String(),
      'actor_display_name': instance.actorDisplayName,
    };

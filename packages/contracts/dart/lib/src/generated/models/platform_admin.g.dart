// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_admin.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformAdmin _$PlatformAdminFromJson(Map<String, dynamic> json) =>
    PlatformAdmin(
      assignmentId: json['assignment_id'] as String,
      userId: json['user_id'] as String,
      displayName: json['display_name'] as String,
      grantedAt: DateTime.parse(json['granted_at'] as String),
      email: json['email'] as String?,
      grantedBy: json['granted_by'] as String?,
      revokedAt: json['revoked_at'] == null
          ? null
          : DateTime.parse(json['revoked_at'] as String),
    );

Map<String, dynamic> _$PlatformAdminToJson(PlatformAdmin instance) =>
    <String, dynamic>{
      'assignment_id': instance.assignmentId,
      'user_id': instance.userId,
      'display_name': instance.displayName,
      'email': instance.email,
      'granted_at': instance.grantedAt.toIso8601String(),
      'granted_by': instance.grantedBy,
      'revoked_at': instance.revokedAt?.toIso8601String(),
    };

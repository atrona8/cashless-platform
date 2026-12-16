// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_admin.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantAdmin _$MerchantAdminFromJson(Map<String, dynamic> json) =>
    MerchantAdmin(
      assignmentId: json['assignment_id'] as String,
      displayName: json['display_name'] as String,
      grantedAt: DateTime.parse(json['granted_at'] as String),
      isSelf: json['is_self'] as bool,
      canRemove: json['can_remove'] as bool,
      canResendInvitation: json['can_resend_invitation'] as bool,
    );

Map<String, dynamic> _$MerchantAdminToJson(MerchantAdmin instance) =>
    <String, dynamic>{
      'assignment_id': instance.assignmentId,
      'display_name': instance.displayName,
      'granted_at': instance.grantedAt.toIso8601String(),
      'is_self': instance.isSelf,
      'can_remove': instance.canRemove,
      'can_resend_invitation': instance.canResendInvitation,
    };

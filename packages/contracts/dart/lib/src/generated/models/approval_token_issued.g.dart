// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'approval_token_issued.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ApprovalTokenIssued _$ApprovalTokenIssuedFromJson(Map<String, dynamic> json) =>
    ApprovalTokenIssued(
      approvalToken: json['approval_token'] as String,
      expiresAt: DateTime.parse(json['expires_at'] as String),
    );

Map<String, dynamic> _$ApprovalTokenIssuedToJson(
  ApprovalTokenIssued instance,
) => <String, dynamic>{
  'approval_token': instance.approvalToken,
  'expires_at': instance.expiresAt.toIso8601String(),
};

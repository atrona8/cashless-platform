// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'staff_session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StaffSession _$StaffSessionFromJson(Map<String, dynamic> json) => StaffSession(
  accessToken: json['access_token'] as String,
  tokenType: $enumDecode(_$StaffSessionTokenTypeEnumMap, json['token_type']),
  expiresAt: DateTime.parse(json['expires_at'] as String),
);

Map<String, dynamic> _$StaffSessionToJson(StaffSession instance) =>
    <String, dynamic>{
      'access_token': instance.accessToken,
      'token_type': instance.tokenType,
      'expires_at': instance.expiresAt.toIso8601String(),
    };

const _$StaffSessionTokenTypeEnumMap = {StaffSessionTokenType.bearer: 'Bearer'};

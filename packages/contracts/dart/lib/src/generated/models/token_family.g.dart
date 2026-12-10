// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'token_family.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TokenFamily _$TokenFamilyFromJson(Map<String, dynamic> json) => TokenFamily(
  fid: json['fid'] as String,
  status: $enumDecode(_$Status7EnumMap, json['status']),
  refreshTokenSha256Current: json['refresh_token_sha256_current'] as String,
);

Map<String, dynamic> _$TokenFamilyToJson(TokenFamily instance) =>
    <String, dynamic>{
      'fid': instance.fid,
      'status': instance.status,
      'refresh_token_sha256_current': instance.refreshTokenSha256Current,
    };

const _$Status7EnumMap = {Status7.active: 'ACTIVE', Status7.revoked: 'REVOKED'};

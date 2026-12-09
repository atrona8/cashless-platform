// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'device_token_signer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeviceTokenSigner _$DeviceTokenSignerFromJson(Map<String, dynamic> json) =>
    DeviceTokenSigner(
      provider: $enumDecode(_$Provider2EnumMap, json['provider']),
      keyId: json['key_id'] as String,
    );

Map<String, dynamic> _$DeviceTokenSignerToJson(DeviceTokenSigner instance) =>
    <String, dynamic>{'provider': instance.provider, 'key_id': instance.keyId};

const _$Provider2EnumMap = {Provider2.kms: 'KMS', Provider2.fake: 'FAKE'};

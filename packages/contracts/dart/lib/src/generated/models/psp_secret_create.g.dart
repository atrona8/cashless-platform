// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'psp_secret_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PspSecretCreate _$PspSecretCreateFromJson(Map<String, dynamic> json) =>
    PspSecretCreate(
      holderPartyId: json['holder_party_id'] as String,
      provider: $enumDecode(_$PspSecretCreateProviderEnumMap, json['provider']),
      credentials: Map<String, String>.from(json['credentials'] as Map),
      notificationSecret: json['notification_secret'] as String?,
    );

Map<String, dynamic> _$PspSecretCreateToJson(PspSecretCreate instance) =>
    <String, dynamic>{
      'holder_party_id': instance.holderPartyId,
      'provider': instance.provider,
      'credentials': instance.credentials,
      'notification_secret': instance.notificationSecret,
    };

const _$PspSecretCreateProviderEnumMap = {
  PspSecretCreateProvider.wave: 'WAVE',
  PspSecretCreateProvider.stripe: 'STRIPE',
  PspSecretCreateProvider.paydunya: 'PAYDUNYA',
};

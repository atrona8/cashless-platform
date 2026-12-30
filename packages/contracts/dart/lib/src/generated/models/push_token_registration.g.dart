// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'push_token_registration.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PushTokenRegistration _$PushTokenRegistrationFromJson(
  Map<String, dynamic> json,
) => PushTokenRegistration(
  platform: $enumDecode(
    _$PushTokenRegistrationPlatformEnumMap,
    json['platform'],
  ),
  token: json['token'] as String,
);

Map<String, dynamic> _$PushTokenRegistrationToJson(
  PushTokenRegistration instance,
) => <String, dynamic>{'platform': instance.platform, 'token': instance.token};

const _$PushTokenRegistrationPlatformEnumMap = {
  PushTokenRegistrationPlatform.android: 'ANDROID',
  PushTokenRegistrationPlatform.ios: 'IOS',
};

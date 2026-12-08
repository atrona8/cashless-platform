// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_email_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorEmailSettings _$OperatorEmailSettingsFromJson(
  Map<String, dynamic> json,
) => OperatorEmailSettings(
  fromAddress: json['from_address'] as String,
  displayName: json['display_name'] as String,
  smtpHost: json['smtp_host'] as String,
  smtpPort: $enumDecode(
    _$OperatorEmailSettingsSmtpPortEnumMap,
    json['smtp_port'],
  ),
  smtpUsername: json['smtp_username'] as String,
  passwordSet: json['password_set'] as bool,
  passwordSetAt: json['password_set_at'] == null
      ? null
      : DateTime.parse(json['password_set_at'] as String),
  lastTest: json['last_test'] == null
      ? null
      : LastTest.fromJson(json['last_test'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updated_at'] as String),
);

Map<String, dynamic> _$OperatorEmailSettingsToJson(
  OperatorEmailSettings instance,
) => <String, dynamic>{
  'from_address': instance.fromAddress,
  'display_name': instance.displayName,
  'smtp_host': instance.smtpHost,
  'smtp_port': instance.smtpPort,
  'smtp_username': instance.smtpUsername,
  'password_set': instance.passwordSet,
  'password_set_at': instance.passwordSetAt?.toIso8601String(),
  'last_test': instance.lastTest,
  'updated_at': instance.updatedAt.toIso8601String(),
};

const _$OperatorEmailSettingsSmtpPortEnumMap = {
  OperatorEmailSettingsSmtpPort.value25: 25,
  OperatorEmailSettingsSmtpPort.value465: 465,
  OperatorEmailSettingsSmtpPort.value587: 587,
  OperatorEmailSettingsSmtpPort.value2525: 2525,
};

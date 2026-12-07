// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_email_settings_update.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorEmailSettingsUpdate _$OperatorEmailSettingsUpdateFromJson(
  Map<String, dynamic> json,
) => OperatorEmailSettingsUpdate(
  fromAddress: json['from_address'] as String,
  displayName: json['display_name'] as String,
  smtpHost: json['smtp_host'] as String,
  smtpPort: $enumDecode(
    _$OperatorEmailSettingsUpdateSmtpPortEnumMap,
    json['smtp_port'],
  ),
  smtpUsername: json['smtp_username'] as String,
  password: json['password'] as String?,
);

Map<String, dynamic> _$OperatorEmailSettingsUpdateToJson(
  OperatorEmailSettingsUpdate instance,
) => <String, dynamic>{
  'from_address': instance.fromAddress,
  'display_name': instance.displayName,
  'smtp_host': instance.smtpHost,
  'smtp_port': instance.smtpPort,
  'smtp_username': instance.smtpUsername,
  'password': instance.password,
};

const _$OperatorEmailSettingsUpdateSmtpPortEnumMap = {
  OperatorEmailSettingsUpdateSmtpPort.value25: 25,
  OperatorEmailSettingsUpdateSmtpPort.value465: 465,
  OperatorEmailSettingsUpdateSmtpPort.value587: 587,
  OperatorEmailSettingsUpdateSmtpPort.value2525: 2525,
};

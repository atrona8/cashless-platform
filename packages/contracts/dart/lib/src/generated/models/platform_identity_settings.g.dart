// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_identity_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformIdentitySettings _$PlatformIdentitySettingsFromJson(
  Map<String, dynamic> json,
) => PlatformIdentitySettings(
  issuer: json['issuer'] as String,
  vendorPinMaxAttempts: (json['vendor_pin_max_attempts'] as num).toInt(),
  approvalTokenMaxSeconds: (json['approval_token_max_seconds'] as num).toInt(),
  approvalTokenSingleUse: json['approval_token_single_use'] as bool,
  deviceTokenSigner: DeviceTokenSigner.fromJson(
    json['device_token_signer'] as Map<String, dynamic>,
  ),
  smsProviders: (json['sms_providers'] as List<dynamic>)
      .map((e) => SmsProviders.fromJson(e as Map<String, dynamic>))
      .toList(),
  perOperatorSmsAccount: json['per_operator_sms_account'] as bool,
);

Map<String, dynamic> _$PlatformIdentitySettingsToJson(
  PlatformIdentitySettings instance,
) => <String, dynamic>{
  'issuer': instance.issuer,
  'vendor_pin_max_attempts': instance.vendorPinMaxAttempts,
  'approval_token_max_seconds': instance.approvalTokenMaxSeconds,
  'approval_token_single_use': instance.approvalTokenSingleUse,
  'device_token_signer': instance.deviceTokenSigner,
  'sms_providers': instance.smsProviders,
  'per_operator_sms_account': instance.perOperatorSmsAccount,
};

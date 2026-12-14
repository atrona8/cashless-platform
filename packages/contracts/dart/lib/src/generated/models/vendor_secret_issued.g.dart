// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vendor_secret_issued.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VendorSecretIssued _$VendorSecretIssuedFromJson(Map<String, dynamic> json) =>
    VendorSecretIssued(
      pin: json['pin'] as String?,
      activationCode: json['activation_code'] as String?,
      activationExpiresAt: json['activation_expires_at'] == null
          ? null
          : DateTime.parse(json['activation_expires_at'] as String),
    );

Map<String, dynamic> _$VendorSecretIssuedToJson(VendorSecretIssued instance) =>
    <String, dynamic>{
      'pin': instance.pin,
      'activation_code': instance.activationCode,
      'activation_expires_at': instance.activationExpiresAt?.toIso8601String(),
    };

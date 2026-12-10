// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_admin.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantAdmin _$MerchantAdminFromJson(Map<String, dynamic> json) =>
    MerchantAdmin(
      displayName: json['display_name'] as String,
      grantedAt: DateTime.parse(json['granted_at'] as String),
    );

Map<String, dynamic> _$MerchantAdminToJson(MerchantAdmin instance) =>
    <String, dynamic>{
      'display_name': instance.displayName,
      'granted_at': instance.grantedAt.toIso8601String(),
    };

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'blocked_vendor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BlockedVendor _$BlockedVendorFromJson(Map<String, dynamic> json) =>
    BlockedVendor(
      vendorId: json['vendor_id'] as String,
      displayName: json['display_name'] as String,
      merchantId: json['merchant_id'] as String,
      merchantName: json['merchant_name'] as String,
      lockedSince: json['locked_since'] == null
          ? null
          : DateTime.parse(json['locked_since'] as String),
    );

Map<String, dynamic> _$BlockedVendorToJson(BlockedVendor instance) =>
    <String, dynamic>{
      'vendor_id': instance.vendorId,
      'display_name': instance.displayName,
      'merchant_id': instance.merchantId,
      'merchant_name': instance.merchantName,
      'locked_since': instance.lockedSince?.toIso8601String(),
    };

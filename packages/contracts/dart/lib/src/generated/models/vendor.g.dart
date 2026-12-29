// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vendor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Vendor _$VendorFromJson(Map<String, dynamic> json) => Vendor(
  vendorId: json['vendor_id'] as String,
  merchantId: json['merchant_id'] as String,
  displayName: json['display_name'] as String,
  status: $enumDecode(_$VendorStatusEnumMap, json['status']),
  locked: json['locked'] as bool,
  posAccess: json['pos_access'] == null
      ? null
      : VendorPosAccess.fromJson(json['pos_access'] as Map<String, dynamic>),
  state: $enumDecodeNullable(_$VendorStateEnumMap, json['state']),
);

Map<String, dynamic> _$VendorToJson(Vendor instance) => <String, dynamic>{
  'vendor_id': instance.vendorId,
  'merchant_id': instance.merchantId,
  'display_name': instance.displayName,
  'status': instance.status,
  'locked': instance.locked,
  'pos_access': instance.posAccess,
  'state': instance.state,
};

const _$VendorStatusEnumMap = {
  VendorStatus.active: 'ACTIVE',
  VendorStatus.disabled: 'DISABLED',
};

const _$VendorStateEnumMap = {
  VendorState.active: 'ACTIVE',
  VendorState.toActivate: 'TO_ACTIVATE',
  VendorState.locked: 'LOCKED',
};

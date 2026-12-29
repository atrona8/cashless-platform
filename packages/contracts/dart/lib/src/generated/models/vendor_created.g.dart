// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vendor_created.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VendorCreated _$VendorCreatedFromJson(Map<String, dynamic> json) =>
    VendorCreated(
      vendorId: json['vendor_id'] as String,
      merchantId: json['merchant_id'] as String,
      displayName: json['display_name'] as String,
      status: $enumDecode(_$VendorStatusEnumMap, json['status']),
      locked: json['locked'] as bool,
      posAccess: json['pos_access'] == null
          ? null
          : VendorPosAccess.fromJson(
              json['pos_access'] as Map<String, dynamic>,
            ),
      state: $enumDecodeNullable(_$VendorStateEnumMap, json['state']),
      pin: json['pin'] as String?,
      activationCode: json['activation_code'] as String?,
      activationExpiresAt: json['activation_expires_at'] == null
          ? null
          : DateTime.parse(json['activation_expires_at'] as String),
    );

Map<String, dynamic> _$VendorCreatedToJson(VendorCreated instance) =>
    <String, dynamic>{
      'vendor_id': instance.vendorId,
      'merchant_id': instance.merchantId,
      'display_name': instance.displayName,
      'status': instance.status,
      'locked': instance.locked,
      'pos_access': instance.posAccess,
      'state': instance.state,
      'pin': instance.pin,
      'activation_code': instance.activationCode,
      'activation_expires_at': instance.activationExpiresAt?.toIso8601String(),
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

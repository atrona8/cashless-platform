// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vendor_pos_access.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VendorPosAccess _$VendorPosAccessFromJson(Map<String, dynamic> json) =>
    VendorPosAccess(
      access: $enumDecode(_$VendorPosAccessAccessEnumMap, json['access']),
      posIds: (json['pos_ids'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$VendorPosAccessToJson(VendorPosAccess instance) =>
    <String, dynamic>{'access': instance.access, 'pos_ids': instance.posIds};

const _$VendorPosAccessAccessEnumMap = {
  VendorPosAccessAccess.all: 'ALL',
  VendorPosAccessAccess.selected: 'SELECTED',
};

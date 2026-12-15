// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vendor_pin_self_change.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VendorPinSelfChange _$VendorPinSelfChangeFromJson(Map<String, dynamic> json) =>
    VendorPinSelfChange(
      oldPin: json['old_pin'] as String,
      newPin: json['new_pin'] as String,
    );

Map<String, dynamic> _$VendorPinSelfChangeToJson(
  VendorPinSelfChange instance,
) => <String, dynamic>{'old_pin': instance.oldPin, 'new_pin': instance.newPin};

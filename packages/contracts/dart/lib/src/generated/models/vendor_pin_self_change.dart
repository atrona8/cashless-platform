// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vendor_pin_self_change.g.dart';

@JsonSerializable()
class VendorPinSelfChange {
  const VendorPinSelfChange({required this.oldPin, required this.newPin});

  factory VendorPinSelfChange.fromJson(Map<String, Object?> json) =>
      _$VendorPinSelfChangeFromJson(json);

  @JsonKey(name: 'old_pin')
  final String oldPin;
  @JsonKey(name: 'new_pin')
  final String newPin;

  Map<String, Object?> toJson() => _$VendorPinSelfChangeToJson(this);
}

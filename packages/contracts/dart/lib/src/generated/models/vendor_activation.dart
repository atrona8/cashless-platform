// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vendor_activation.g.dart';

@JsonSerializable()
class VendorActivation {
  const VendorActivation({required this.code, required this.pin});

  factory VendorActivation.fromJson(Map<String, Object?> json) =>
      _$VendorActivationFromJson(json);

  final String code;
  final String pin;

  Map<String, Object?> toJson() => _$VendorActivationToJson(this);
}

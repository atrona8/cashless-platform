// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vendor_create.g.dart';

@JsonSerializable()
class VendorCreate {
  const VendorCreate({required this.displayName});

  factory VendorCreate.fromJson(Map<String, Object?> json) =>
      _$VendorCreateFromJson(json);

  @JsonKey(name: 'display_name')
  final String displayName;

  Map<String, Object?> toJson() => _$VendorCreateToJson(this);
}

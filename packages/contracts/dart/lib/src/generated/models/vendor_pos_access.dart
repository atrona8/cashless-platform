// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vendor_pos_access_access.dart';

part 'vendor_pos_access.g.dart';

/// Points de vente où le vendeur peut vendre. `ALL` (défaut) : tous ceux du commerçant, sans `pos_ids`.
/// `SELECTED` : la liste `pos_ids`, jamais vide.
///
@JsonSerializable()
class VendorPosAccess {
  const VendorPosAccess({required this.access, this.posIds});

  factory VendorPosAccess.fromJson(Map<String, Object?> json) =>
      _$VendorPosAccessFromJson(json);

  final VendorPosAccessAccess access;
  @JsonKey(name: 'pos_ids')
  final List<String>? posIds;

  Map<String, Object?> toJson() => _$VendorPosAccessToJson(this);
}

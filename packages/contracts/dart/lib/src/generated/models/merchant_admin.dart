// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timestamp.dart';

part 'merchant_admin.g.dart';

/// Administrateur actif d'un commerçant, avec son nom affiché et sa date d'attribution seulement.
@JsonSerializable()
class MerchantAdmin {
  const MerchantAdmin({required this.displayName, required this.grantedAt});

  factory MerchantAdmin.fromJson(Map<String, Object?> json) =>
      _$MerchantAdminFromJson(json);

  @JsonKey(name: 'display_name')
  final String displayName;
  @JsonKey(name: 'granted_at')
  final Timestamp grantedAt;

  Map<String, Object?> toJson() => _$MerchantAdminToJson(this);
}

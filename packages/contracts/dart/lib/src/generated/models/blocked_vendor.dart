// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'blocked_vendor.g.dart';

/// Vendeur bloqué d'un événement (lecture de la vue `vendor_public`). Ne contient jamais le PIN, son empreinte ni.
/// le compteur d'échecs.
///
@JsonSerializable()
class BlockedVendor {
  const BlockedVendor({
    required this.vendorId,
    required this.displayName,
    required this.merchantId,
    required this.merchantName,
    required this.lockedSince,
  });

  factory BlockedVendor.fromJson(Map<String, Object?> json) =>
      _$BlockedVendorFromJson(json);

  @JsonKey(name: 'vendor_id')
  final String vendorId;
  @JsonKey(name: 'display_name')
  final String displayName;
  @JsonKey(name: 'merchant_id')
  final String merchantId;

  /// Nom du commerçant du vendeur.
  @JsonKey(name: 'merchant_name')
  final String merchantName;

  /// Heure de la dernière ligne d'audit `VENDOR_LOCKED` du vendeur ; `null` si elle est inconnue.
  @JsonKey(name: 'locked_since')
  final DateTime? lockedSince;

  Map<String, Object?> toJson() => _$BlockedVendorToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vendor_pos_access.dart';
import 'vendor_state.dart';
import 'vendor_status.dart';

part 'vendor_created.g.dart';

/// Vendeur créé ; le secret est rendu une seule fois (réponse transitoire, jamais rejouée).
@JsonSerializable()
class VendorCreated {
  const VendorCreated({
    required this.vendorId,
    required this.merchantId,
    required this.displayName,
    required this.status,
    required this.locked,
    this.posAccess,
    this.state,
    this.pin,
    this.activationCode,
    this.activationExpiresAt,
  });

  factory VendorCreated.fromJson(Map<String, Object?> json) =>
      _$VendorCreatedFromJson(json);

  @JsonKey(name: 'vendor_id')
  final String vendorId;
  @JsonKey(name: 'merchant_id')
  final String merchantId;
  @JsonKey(name: 'display_name')
  final String displayName;
  final VendorStatus status;
  final bool locked;
  @JsonKey(name: 'pos_access')
  final VendorPosAccess? posAccess;
  final VendorState? state;
  final String? pin;
  @JsonKey(name: 'activation_code')
  final String? activationCode;
  @JsonKey(name: 'activation_expires_at')
  final DateTime? activationExpiresAt;

  Map<String, Object?> toJson() => _$VendorCreatedToJson(this);
}

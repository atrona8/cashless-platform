// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vendor_pin_change.g.dart';

/// Sans champ (ADR-307, research R-28) : `setVendorPin` réinitialise le PIN, l'administrateur ne le tape plus.
@JsonSerializable()
class VendorPinChange {
  const VendorPinChange();

  factory VendorPinChange.fromJson(Map<String, Object?> json) =>
      _$VendorPinChangeFromJson(json);

  Map<String, Object?> toJson() => _$VendorPinChangeToJson(this);
}

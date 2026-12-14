// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vendor_secret_issued.g.dart';

/// Réponse transitoire (E3) : jamais conservée ni rejouée par l'idempotence.
/// En `GENERATED` : `pin` (tiré par le serveur). En `SELF_CHOSEN` : `activation_code` et `activation_expires_at`.
/// Les deux ne sont jamais présents ensemble.
///
@JsonSerializable()
class VendorSecretIssued {
  const VendorSecretIssued({
    this.pin,
    this.activationCode,
    this.activationExpiresAt,
  });

  factory VendorSecretIssued.fromJson(Map<String, Object?> json) =>
      _$VendorSecretIssuedFromJson(json);

  final String? pin;
  @JsonKey(name: 'activation_code')
  final String? activationCode;
  @JsonKey(name: 'activation_expires_at')
  final DateTime? activationExpiresAt;

  Map<String, Object?> toJson() => _$VendorSecretIssuedToJson(this);
}

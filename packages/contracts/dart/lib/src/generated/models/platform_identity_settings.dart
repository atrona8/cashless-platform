// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'device_token_signer.dart';
import 'sms_providers.dart';

part 'platform_identity_settings.g.dart';

/// Valeurs en vigueur de l'identité et des SMS de la plateforme. Liste fermée : jamais de clé, de mot de passe ni.
/// de jeton.
///
@JsonSerializable()
class PlatformIdentitySettings {
  const PlatformIdentitySettings({
    required this.issuer,
    required this.vendorPinMaxAttempts,
    required this.approvalTokenMaxSeconds,
    required this.approvalTokenSingleUse,
    required this.deviceTokenSigner,
    required this.smsProviders,
    required this.perOperatorSmsAccount,
  });

  factory PlatformIdentitySettings.fromJson(Map<String, Object?> json) =>
      _$PlatformIdentitySettingsFromJson(json);

  final String issuer;

  /// Essais de PIN faux avant blocage du vendeur.
  @JsonKey(name: 'vendor_pin_max_attempts')
  final int vendorPinMaxAttempts;

  /// Durée maximale (secondes) au-delà de laquelle l'API refuse un jeton d'approbation.
  @JsonKey(name: 'approval_token_max_seconds')
  final int approvalTokenMaxSeconds;

  /// Un jeton d'approbation ne sert qu'une fois (`jti` consommé).
  @JsonKey(name: 'approval_token_single_use')
  final bool approvalTokenSingleUse;
  @JsonKey(name: 'device_token_signer')
  final DeviceTokenSigner deviceTokenSigner;

  /// Chaîne des fournisseurs de SMS de la plateforme (codes à usage unique), dans l'ordre d'essai.
  @JsonKey(name: 'sms_providers')
  final List<SmsProviders> smsProviders;

  /// Vrai quand la plateforme autorise les comptes SMS des prestataires (`getPlatformSmsPolicy`).
  @JsonKey(name: 'per_operator_sms_account')
  final bool perOperatorSmsAccount;

  Map<String, Object?> toJson() => _$PlatformIdentitySettingsToJson(this);
}

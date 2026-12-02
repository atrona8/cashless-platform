// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Étape de clôture d'un événement (SPECIFICATION §12.1). Les six étapes se font en `SETTLING`, dans l'ordre :.
/// `BREAKAGE`, `DEPOSIT_FORFEIT`, `PROMO_EXPIRY`, `PITCH_FEES`, `OPERATOR_FEE`, `PLATFORM_FEE`.
///
@JsonEnum()
enum ClosingStep {
  @JsonValue('PITCH_FEES')
  pitchFees('PITCH_FEES'),
  @JsonValue('OPERATOR_FEE')
  operatorFee('OPERATOR_FEE'),
  @JsonValue('PLATFORM_FEE')
  platformFee('PLATFORM_FEE'),
  @JsonValue('BREAKAGE')
  breakage('BREAKAGE'),
  @JsonValue('DEPOSIT_FORFEIT')
  depositForfeit('DEPOSIT_FORFEIT'),
  @JsonValue('PROMO_EXPIRY')
  promoExpiry('PROMO_EXPIRY');

  const ClosingStep(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}

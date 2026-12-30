// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Motif, liste fermée : montant mal saisi (`AMOUNT_ERROR`), mauvais bracelet (`WRONG_MEDIA`), argent non reçu.
/// (`CASH_NOT_RECEIVED`).
///
@JsonEnum()
enum CashTopupCorrectionReason {
  @JsonValue('AMOUNT_ERROR')
  amountError('AMOUNT_ERROR'),
  @JsonValue('WRONG_MEDIA')
  wrongMedia('WRONG_MEDIA'),
  @JsonValue('CASH_NOT_RECEIVED')
  cashNotReceived('CASH_NOT_RECEIVED');

  const CashTopupCorrectionReason(this.json);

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

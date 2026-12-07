// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Mode de l'application cliente du prestataire ; `NONE` en production.
@JsonEnum()
enum OperatorAppLedgerCustomerAppMode {
  @JsonValue('NONE')
  none('NONE'),
  @JsonValue('MEDIA_TOPUP')
  mediaTopup('MEDIA_TOPUP'),
  @JsonValue('MEDIA_TOPUP_QR')
  mediaTopupQr('MEDIA_TOPUP_QR'),
  @JsonValue('APP_WALLET')
  appWallet('APP_WALLET');

  const OperatorAppLedgerCustomerAppMode(this.json);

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

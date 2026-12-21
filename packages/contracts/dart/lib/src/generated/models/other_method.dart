// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Moyen d'un paiement fait hors du système (compte `A-AUTRE-<moyen>`).
@JsonEnum()
enum OtherMethod {
  @JsonValue('WAVE')
  wave('WAVE'),
  @JsonValue('ORANGE_MONEY')
  orangeMoney('ORANGE_MONEY'),
  @JsonValue('CARD_TPE')
  cardTpe('CARD_TPE'),
  @JsonValue('BANK_TRANSFER')
  bankTransfer('BANK_TRANSFER'),
  @JsonValue('OTHER')
  other('OTHER');

  const OtherMethod(this.json);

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

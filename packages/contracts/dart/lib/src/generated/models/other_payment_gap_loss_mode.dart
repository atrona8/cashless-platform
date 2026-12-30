// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Voie de perte possible (ADR-477) : `SINGLE`, une perte de cet achat ; `GROUP`, une perte groupée avec les.
/// autres achats restants de la caisse ; `NONE`, aucune pour l'instant.
///
@JsonEnum()
enum OtherPaymentGapLossMode {
  @JsonValue('SINGLE')
  single('SINGLE'),
  @JsonValue('GROUP')
  group('GROUP'),
  @JsonValue('NONE')
  none('NONE');

  const OtherPaymentGapLossMode(this.json);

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

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// État d'une demande d'annulation hors délai (SUP-08). `VALIDATED` et `REFUSED` sont terminaux.
@JsonEnum()
enum SaleReversalRequestStatus {
  @JsonValue('PENDING')
  pending('PENDING'),
  @JsonValue('VALIDATED')
  validated('VALIDATED'),
  @JsonValue('REFUSED')
  refused('REFUSED');

  const SaleReversalRequestStatus(this.json);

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

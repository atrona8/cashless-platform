// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum AgeBand {
  @JsonValue('UNDER_18')
  under18('UNDER_18'),
  @JsonValue('18_24')
  value1824('18_24'),
  @JsonValue('25_34')
  value2534('25_34'),
  @JsonValue('35_44')
  value3544('35_44'),
  @JsonValue('45_54')
  value4554('45_54'),
  @JsonValue('55_PLUS')
  value55Plus('55_PLUS');

  const AgeBand(this.json);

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

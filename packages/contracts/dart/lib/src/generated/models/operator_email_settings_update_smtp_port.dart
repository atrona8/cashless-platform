// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum OperatorEmailSettingsUpdateSmtpPort {
  @JsonValue(25)
  value25(25),
  @JsonValue(465)
  value465(465),
  @JsonValue(587)
  value587(587),
  @JsonValue(2525)
  value2525(2525);

  const OperatorEmailSettingsUpdateSmtpPort(this.json);

  final int? json;
  int toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to int. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as int;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}

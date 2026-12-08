// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum OperatorTestEmailResultFailureCode {
  @JsonValue('AUTH_FAILED')
  authFailed('AUTH_FAILED'),
  @JsonValue('CONNECTION_FAILED')
  connectionFailed('CONNECTION_FAILED'),
  @JsonValue('TLS_REQUIRED')
  tlsRequired('TLS_REQUIRED'),
  @JsonValue('TIMEOUT')
  timeout('TIMEOUT'),
  @JsonValue('ADDRESS_REFUSED')
  addressRefused('ADDRESS_REFUSED'),

  /// The name has been replaced because it contains a keyword. Original name: `null`.
  @JsonValue(null)
  valueNull(null);

  const OperatorTestEmailResultFailureCode(this.json);

  final String? json;
  String? toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String?. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String?;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}

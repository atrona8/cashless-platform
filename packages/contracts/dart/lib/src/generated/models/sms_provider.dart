// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Fournisseurs de SMS, liste fermée (URL fixe dans le code). Le fournisseur réel viendra (point ouvert).
@JsonEnum()
enum SmsProvider {
  @JsonValue('FAKE_A')
  fakeA('FAKE_A'),
  @JsonValue('FAKE_B')
  fakeB('FAKE_B');

  const SmsProvider(this.json);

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

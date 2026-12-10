// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Cause d'un échec d'envoi de SMS, liste fermée. Jamais le texte d'erreur du fournisseur.
@JsonEnum()
enum SmsFailureCode {
  @JsonValue('AUTH_FAILED')
  authFailed('AUTH_FAILED'),
  @JsonValue('CONNECTION_FAILED')
  connectionFailed('CONNECTION_FAILED'),
  @JsonValue('TIMEOUT')
  timeout('TIMEOUT'),
  @JsonValue('SENDER_REFUSED')
  senderRefused('SENDER_REFUSED'),
  @JsonValue('RECIPIENT_REFUSED')
  recipientRefused('RECIPIENT_REFUSED');

  const SmsFailureCode(this.json);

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

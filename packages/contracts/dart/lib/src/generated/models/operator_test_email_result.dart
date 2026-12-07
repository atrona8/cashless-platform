// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'operator_test_email_result_failure_code.dart';
import 'timestamp.dart';

part 'operator_test_email_result.g.dart';

/// Résultat d'un e-mail d'essai (14f). Le texte d'erreur du serveur n'est jamais rendu.
@JsonSerializable()
class OperatorTestEmailResult {
  const OperatorTestEmailResult({
    required this.ok,
    required this.failureCode,
    required this.testedAt,
    required this.recipientMasked,
  });

  factory OperatorTestEmailResult.fromJson(Map<String, Object?> json) =>
      _$OperatorTestEmailResultFromJson(json);

  final bool ok;
  @JsonKey(name: 'failure_code')
  final OperatorTestEmailResultFailureCode? failureCode;
  @JsonKey(name: 'tested_at')
  final Timestamp testedAt;

  /// Destinataire masqué, par exemple `a•••@exemple.sn`.
  @JsonKey(name: 'recipient_masked')
  final String recipientMasked;

  Map<String, Object?> toJson() => _$OperatorTestEmailResultToJson(this);
}

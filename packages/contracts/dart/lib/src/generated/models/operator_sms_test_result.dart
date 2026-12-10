// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sms_failure_code.dart';
import 'timestamp.dart';

part 'operator_sms_test_result.g.dart';

/// Résultat d'un SMS d'essai. Le texte d'erreur du fournisseur n'est jamais rendu.
@JsonSerializable()
class OperatorSmsTestResult {
  const OperatorSmsTestResult({
    required this.ok,
    required this.failureCode,
    required this.testedAt,
    required this.recipientMasked,
  });

  factory OperatorSmsTestResult.fromJson(Map<String, Object?> json) =>
      _$OperatorSmsTestResultFromJson(json);

  final bool ok;
  @JsonKey(name: 'failure_code')
  final SmsFailureCode? failureCode;
  @JsonKey(name: 'tested_at')
  final Timestamp testedAt;

  /// Numéro masqué, par exemple `+221•••••••12`.
  @JsonKey(name: 'recipient_masked')
  final String recipientMasked;

  Map<String, Object?> toJson() => _$OperatorSmsTestResultToJson(this);
}

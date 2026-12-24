// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'payout_result_validation.g.dart';

@JsonSerializable()
class PayoutResultValidation {
  const PayoutResultValidation({required this.resultEntryNo});

  factory PayoutResultValidation.fromJson(Map<String, Object?> json) =>
      _$PayoutResultValidationFromJson(json);

  /// Numéro de la saisie lue (`Payout.result_entry_no`).
  @JsonKey(name: 'result_entry_no')
  final int resultEntryNo;

  Map<String, Object?> toJson() => _$PayoutResultValidationToJson(this);
}

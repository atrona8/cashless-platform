// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'payout_result_rejection.g.dart';

@JsonSerializable()
class PayoutResultRejection {
  const PayoutResultRejection({
    required this.resultEntryNo,
    required this.reason,
  });

  factory PayoutResultRejection.fromJson(Map<String, Object?> json) =>
      _$PayoutResultRejectionFromJson(json);

  /// Numéro de la saisie lue (`Payout.result_entry_no`).
  @JsonKey(name: 'result_entry_no')
  final int resultEntryNo;
  final String reason;

  Map<String, Object?> toJson() => _$PayoutResultRejectionToJson(this);
}

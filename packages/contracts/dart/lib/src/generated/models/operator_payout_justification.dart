// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'operator_payout_justification_line.dart';

part 'operator_payout_justification.g.dart';

/// Justificatif d'un versement unique au prestataire (ADR-313) ; `total` est la somme des `lines`.
@JsonSerializable()
class OperatorPayoutJustification {
  const OperatorPayoutJustification({
    required this.ledgerId,
    required this.payoutId,
    required this.lines,
    required this.total,
  });

  factory OperatorPayoutJustification.fromJson(Map<String, Object?> json) =>
      _$OperatorPayoutJustificationFromJson(json);

  @JsonKey(name: 'ledger_id')
  final String ledgerId;
  @JsonKey(name: 'payout_id')
  final String payoutId;
  final List<OperatorPayoutJustificationLine> lines;
  final int total;

  Map<String, Object?> toJson() => _$OperatorPayoutJustificationToJson(this);
}

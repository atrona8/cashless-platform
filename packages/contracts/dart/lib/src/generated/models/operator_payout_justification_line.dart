// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'operator_payout_justification_line_party_kind.dart';

part 'operator_payout_justification_line.g.dart';

@JsonSerializable()
class OperatorPayoutJustificationLine {
  const OperatorPayoutJustificationLine({
    required this.partyId,
    required this.partyKind,
    required this.accountCode,
    required this.amount,
  });

  factory OperatorPayoutJustificationLine.fromJson(Map<String, Object?> json) =>
      _$OperatorPayoutJustificationLineFromJson(json);

  @JsonKey(name: 'party_id')
  final String partyId;
  @JsonKey(name: 'party_kind')
  final OperatorPayoutJustificationLinePartyKind partyKind;

  /// Compte de droit soldé par cette ligne.
  @JsonKey(name: 'account_code')
  final String accountCode;
  final int amount;

  Map<String, Object?> toJson() =>
      _$OperatorPayoutJustificationLineToJson(this);
}

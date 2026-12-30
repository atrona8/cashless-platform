// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'balance.dart';
import 'currency.dart';

part 'desk_topup_correction_result.g.dart';

@JsonSerializable()
class DeskTopupCorrectionResult {
  const DeskTopupCorrectionResult({
    required this.correctionId,
    required this.reversalTransactionId,
    required this.correctedTransactionId,
    required this.oldAmount,
    required this.newAmount,
    required this.currency,
    required this.balanceAfter,
  });

  factory DeskTopupCorrectionResult.fromJson(Map<String, Object?> json) =>
      _$DeskTopupCorrectionResultFromJson(json);

  @JsonKey(name: 'correction_id')
  final String correctionId;

  /// Annulation de la recharge erronée.
  @JsonKey(name: 'reversal_transaction_id')
  final String reversalTransactionId;

  /// Bonne recharge ; null pour une annulation (`CANCEL`).
  @JsonKey(name: 'corrected_transaction_id')
  final String? correctedTransactionId;
  @JsonKey(name: 'old_amount')
  final Amount oldAmount;

  /// Montant corrigé ; null pour une annulation.
  @JsonKey(name: 'new_amount')
  final int? newAmount;
  final Currency currency;
  @JsonKey(name: 'balance_after')
  final Balance balanceAfter;

  Map<String, Object?> toJson() => _$DeskTopupCorrectionResultToJson(this);
}

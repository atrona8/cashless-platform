// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'cash_topup_correction_reason.dart';
import 'currency.dart';

part 'cash_topup_correction.g.dart';

@JsonSerializable()
class CashTopupCorrection {
  const CashTopupCorrection({
    required this.correctionId,
    required this.createdAt,
    required this.wrongTransactionId,
    required this.reversalTransactionId,
    required this.correctedTransactionId,
    required this.oldAmount,
    required this.newAmount,
    required this.currency,
    required this.reason,
    required this.cashierId,
    required this.supervisorId,
    required this.cashSessionId,
    this.cashierName,
    this.supervisorName,
  });

  factory CashTopupCorrection.fromJson(Map<String, Object?> json) =>
      _$CashTopupCorrectionFromJson(json);

  @JsonKey(name: 'correction_id')
  final String correctionId;
  @JsonKey(name: 'created_at')
  final DateTime createdAt;
  @JsonKey(name: 'wrong_transaction_id')
  final String wrongTransactionId;
  @JsonKey(name: 'reversal_transaction_id')
  final String reversalTransactionId;
  @JsonKey(name: 'corrected_transaction_id')
  final String? correctedTransactionId;
  @JsonKey(name: 'old_amount')
  final Amount oldAmount;

  /// Montant corrigé ; null pour une annulation.
  @JsonKey(name: 'new_amount')
  final int? newAmount;
  final Currency currency;
  final CashTopupCorrectionReason reason;
  @JsonKey(name: 'cashier_id')
  final String cashierId;
  @JsonKey(name: 'cashier_name')
  final String? cashierName;
  @JsonKey(name: 'supervisor_id')
  final String supervisorId;
  @JsonKey(name: 'supervisor_name')
  final String? supervisorName;
  @JsonKey(name: 'cash_session_id')
  final String cashSessionId;

  Map<String, Object?> toJson() => _$CashTopupCorrectionToJson(this);
}

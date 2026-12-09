// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'approval_request_status.dart';
import 'currency.dart';

part 'cash_deposit.g.dart';

/// Demande de dépôt en banque des espèces (`CASH_DEPOSIT`) d'un grand livre.
@JsonSerializable()
class CashDeposit {
  const CashDeposit({
    required this.approvalRequestId,
    required this.status,
    required this.amount,
    required this.currency,
    required this.bankReference,
    required this.requestedBy,
    required this.requestedAt,
    this.decidedBy,
    this.decidedAt,
    this.transactionId,
  });

  factory CashDeposit.fromJson(Map<String, Object?> json) =>
      _$CashDepositFromJson(json);

  @JsonKey(name: 'approval_request_id')
  final String approvalRequestId;
  final ApprovalRequestStatus status;
  final Amount amount;
  final Currency currency;
  @JsonKey(name: 'bank_reference')
  final String bankReference;
  @JsonKey(name: 'requested_by')
  final String requestedBy;
  @JsonKey(name: 'requested_at')
  final DateTime requestedAt;
  @JsonKey(name: 'decided_by')
  final String? decidedBy;
  @JsonKey(name: 'decided_at')
  final DateTime? decidedAt;

  /// Écriture produite à l'exécution, si la demande a été exécutée.
  @JsonKey(name: 'transaction_id')
  final String? transactionId;

  Map<String, Object?> toJson() => _$CashDepositToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'other_method.dart';
import 'other_payment_loss_kind.dart';
import 'purchases.dart';
import 'timestamp.dart';

part 'other_payment_loss.g.dart';

/// Perte d'achats « Autre », non annulée (ADR-477).
@JsonSerializable()
class OtherPaymentLoss {
  const OtherPaymentLoss({
    required this.lossTransactionId,
    required this.kind,
    required this.amount,
    required this.otherMethod,
    required this.cashSessionId,
    required this.reason,
    required this.createdAt,
    required this.purchases,
  });

  factory OtherPaymentLoss.fromJson(Map<String, Object?> json) =>
      _$OtherPaymentLossFromJson(json);

  @JsonKey(name: 'loss_transaction_id')
  final String lossTransactionId;
  final OtherPaymentLossKind kind;
  final Amount amount;
  @JsonKey(name: 'other_method')
  final OtherMethod otherMethod;
  @JsonKey(name: 'cash_session_id')
  final String? cashSessionId;
  final String reason;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;
  final List<Purchases> purchases;

  Map<String, Object?> toJson() => _$OtherPaymentLossToJson(this);
}

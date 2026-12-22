// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'other_method.dart';
import 'timestamp.dart';

part 'other_payment_gap.g.dart';

/// Achat « Autre » sans ligne de relevé rapprochée (vue `other_payment_gap`) : ni contre-passé, ni rapproché,.
/// ni passé en perte.
///
@JsonSerializable()
class OtherPaymentGap {
  const OtherPaymentGap({
    required this.otherPaymentId,
    required this.ledgerId,
    required this.txId,
    required this.otherMethod,
    required this.amount,
    required this.createdAt,
    this.cashSessionId,
  });

  factory OtherPaymentGap.fromJson(Map<String, Object?> json) =>
      _$OtherPaymentGapFromJson(json);

  @JsonKey(name: 'other_payment_id')
  final String otherPaymentId;
  @JsonKey(name: 'ledger_id')
  final String ledgerId;
  @JsonKey(name: 'tx_id')
  final String txId;
  @JsonKey(name: 'other_method')
  final OtherMethod otherMethod;
  final Amount amount;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;
  @JsonKey(name: 'cash_session_id')
  final String? cashSessionId;

  Map<String, Object?> toJson() => _$OtherPaymentGapToJson(this);
}

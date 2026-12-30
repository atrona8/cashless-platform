// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'other_method.dart';
import 'other_payment_gap_loss_mode.dart';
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
    this.lossMode,
    this.lossMaxAmount,
    this.remainingCount,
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

  /// Voie de perte possible (ADR-477) : `SINGLE`, une perte de cet achat ; `GROUP`, une perte groupée avec les.
  /// autres achats restants de la caisse ; `NONE`, aucune pour l'instant.
  ///
  @JsonKey(name: 'loss_mode')
  final OtherPaymentGapLossMode? lossMode;

  /// Montant maximal de la perte par cette voie ; 0 si `NONE`.
  @JsonKey(name: 'loss_max_amount')
  final int? lossMaxAmount;

  /// Achats de la même caisse et du même moyen encore à justifier, celui-ci compris.
  @JsonKey(name: 'remaining_count')
  final int? remainingCount;

  Map<String, Object?> toJson() => _$OtherPaymentGapToJson(this);
}

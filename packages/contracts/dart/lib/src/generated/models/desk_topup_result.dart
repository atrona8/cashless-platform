// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'balance.dart';
import 'currency.dart';
import 'deposit_state.dart';
import 'desk_topup_result_method.dart';
import 'other_method.dart';
import 'topup_result_status.dart';
import 'topup_result_type.dart';

part 'desk_topup_result.g.dart';

/// Résultat de `createDeskTopup` : celui d'une recharge (`TopupResult`) et le moyen utilisé.
///
@JsonSerializable()
class DeskTopupResult {
  const DeskTopupResult({
    required this.transactionId,
    required this.idempotencyKey,
    required this.type,
    required this.status,
    required this.amount,
    required this.currency,
    required this.walletId,
    required this.balanceAfter,
    required this.method,
    this.cashSessionId,
    this.deposit,
    this.otherMethod,
    this.otherPaymentId,
    this.mediaActivated,
    this.activationFee,
  });

  factory DeskTopupResult.fromJson(Map<String, Object?> json) =>
      _$DeskTopupResultFromJson(json);

  @JsonKey(name: 'transaction_id')
  final String transactionId;
  @JsonKey(name: 'idempotency_key')
  final String idempotencyKey;
  final TopupResultType type;
  final TopupResultStatus status;
  final Amount amount;
  final Currency currency;
  @JsonKey(name: 'wallet_id')
  final String walletId;
  @JsonKey(name: 'balance_after')
  final Balance balanceAfter;

  /// Session de caisse de la recharge (`TOPUP_CASH`, `TOPUP_OTHER`) ; null pour une recharge PSP.
  @JsonKey(name: 'cash_session_id')
  final String? cashSessionId;
  final DepositState? deposit;
  final DeskTopupResultMethod method;
  @JsonKey(name: 'other_method')
  final OtherMethod? otherMethod;

  /// Achat « Autre » créé (moyen `OTHER`) ; null pour `CASH`.
  @JsonKey(name: 'other_payment_id')
  final String? otherPaymentId;

  /// Vrai si la recharge a activé le bracelet.
  @JsonKey(name: 'media_activated')
  final bool? mediaActivated;

  /// Frais d'activation pris sur cette recharge (ADR-441) ; absent si aucun. `deposit` rend alors la.
  /// caution prise sur cette recharge (`HELD`).
  ///
  @JsonKey(name: 'activation_fee')
  final int? activationFee;

  Map<String, Object?> toJson() => _$DeskTopupResultToJson(this);
}

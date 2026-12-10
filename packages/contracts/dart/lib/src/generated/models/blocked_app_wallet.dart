// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'blocked_app_wallet_cause.dart';
import 'currency.dart';
import 'timestamp.dart';

part 'blocked_app_wallet.g.dart';

/// Portefeuille d'événement bloqué par une contestation de paiement et non débloqué (OPE-14).
@JsonSerializable()
class BlockedAppWallet {
  const BlockedAppWallet({
    required this.walletId,
    required this.eventId,
    required this.ledgerId,
    required this.currency,
    required this.blockedAt,
    required this.cause,
    required this.chargebackCount,
    required this.chargebackAmount,
    required this.unblockable,
    required this.pendingRequestId,
  });

  factory BlockedAppWallet.fromJson(Map<String, Object?> json) =>
      _$BlockedAppWalletFromJson(json);

  @JsonKey(name: 'wallet_id')
  final String walletId;
  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'ledger_id')
  final String ledgerId;
  final Currency currency;
  @JsonKey(name: 'blocked_at')
  final Timestamp blockedAt;
  final BlockedAppWalletCause cause;
  @JsonKey(name: 'chargeback_count')
  final int chargebackCount;
  @JsonKey(name: 'chargeback_amount')
  final Amount chargebackAmount;

  /// `true` si le déblocage peut être demandé (cause : la contestation seule).
  final bool unblockable;

  /// Demande de déblocage `WALLET_UNBLOCK` en attente, s'il y en a une.
  @JsonKey(name: 'pending_request_id')
  final String? pendingRequestId;

  Map<String, Object?> toJson() => _$BlockedAppWalletToJson(this);
}

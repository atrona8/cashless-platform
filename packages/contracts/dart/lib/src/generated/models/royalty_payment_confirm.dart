// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'royalty_payment_confirm.g.dart';

@JsonSerializable()
class RoyaltyPaymentConfirm {
  const RoyaltyPaymentConfirm({
    required this.paidOn,
    required this.reference,
    this.payoutId,
  });

  factory RoyaltyPaymentConfirm.fromJson(Map<String, Object?> json) =>
      _$RoyaltyPaymentConfirmFromJson(json);

  @JsonKey(name: 'paid_on')
  final DateTime paidOn;
  final String reference;

  /// Versement `PLATFORM` confirmé auquel la redevance est liée ; exigé par le serveur (ADR-413).
  @JsonKey(name: 'payout_id')
  final String? payoutId;

  Map<String, Object?> toJson() => _$RoyaltyPaymentConfirmToJson(this);
}

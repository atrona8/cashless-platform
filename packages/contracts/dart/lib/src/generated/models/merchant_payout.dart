// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'currency.dart';
import 'merchant_payout_method.dart';
import 'merchant_payout_status.dart';
import 'timestamp.dart';

part 'merchant_payout.g.dart';

/// Versement dont le commerçant est bénéficiaire. Ne porte jamais d'IBAN, de numéro ni d'auteur.
@JsonSerializable()
class MerchantPayout {
  const MerchantPayout({
    required this.payoutId,
    required this.eventId,
    required this.eventName,
    required this.amount,
    required this.currency,
    required this.status,
    required this.method,
    required this.initiatedAt,
    required this.confirmedAt,
    required this.externalReference,
  });

  factory MerchantPayout.fromJson(Map<String, Object?> json) =>
      _$MerchantPayoutFromJson(json);

  @JsonKey(name: 'payout_id')
  final String payoutId;
  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'event_name')
  final String eventName;
  final Amount amount;
  final Currency currency;
  final MerchantPayoutStatus status;
  final MerchantPayoutMethod method;
  @JsonKey(name: 'initiated_at')
  final Timestamp initiatedAt;
  @JsonKey(name: 'confirmed_at')
  final DateTime? confirmedAt;
  @JsonKey(name: 'external_reference')
  final String? externalReference;

  Map<String, Object?> toJson() => _$MerchantPayoutToJson(this);
}

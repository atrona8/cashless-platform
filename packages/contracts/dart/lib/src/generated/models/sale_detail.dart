// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';
import 'sale_detail_channel.dart';
import 'sale_detail_line.dart';
import 'sale_detail_source.dart';
import 'sale_detail_status.dart';
import 'timestamp.dart';

part 'sale_detail.g.dart';

/// Vente et ses lignes. Aucun identifiant de portefeuille ni donnée du festivalier.
@JsonSerializable()
class SaleDetail {
  const SaleDetail({
    required this.transactionId,
    required this.eventId,
    required this.occurredAt,
    required this.amount,
    required this.currency,
    required this.posId,
    required this.merchantId,
    required this.vendorId,
    required this.deviceId,
    required this.source,
    required this.channel,
    required this.status,
    required this.lines,
    this.posName,
    this.merchantName,
    this.vendorName,
    this.deviceName,
    this.reversalTransactionId,
  });

  factory SaleDetail.fromJson(Map<String, Object?> json) =>
      _$SaleDetailFromJson(json);

  @JsonKey(name: 'transaction_id')
  final String transactionId;
  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'occurred_at')
  final Timestamp occurredAt;
  final int amount;
  final Currency currency;
  @JsonKey(name: 'pos_id')
  final String? posId;
  @JsonKey(name: 'merchant_id')
  final String? merchantId;
  @JsonKey(name: 'vendor_id')
  final String? vendorId;
  @JsonKey(name: 'device_id')
  final String? deviceId;

  /// Nom du point de vente (facultatif ; ADR-410).
  @JsonKey(name: 'pos_name')
  final String? posName;

  /// Nom du commerçant (facultatif ; ADR-410).
  @JsonKey(name: 'merchant_name')
  final String? merchantName;

  /// Nom affiché du vendeur, rendu à qui peut lire la vente (facultatif ; ADR-410).
  @JsonKey(name: 'vendor_name')
  final String? vendorName;

  /// Nom de poste du terminal, sinon numéro de série (facultatif ; ADR-410).
  @JsonKey(name: 'device_name')
  final String? deviceName;
  final SaleDetailSource source;
  final SaleDetailChannel channel;
  final SaleDetailStatus status;

  /// Annulation de la vente (présente quand `status = REVERSED`).
  @JsonKey(name: 'reversal_transaction_id')
  final String? reversalTransactionId;
  final List<SaleDetailLine> lines;

  Map<String, Object?> toJson() => _$SaleDetailToJson(this);
}

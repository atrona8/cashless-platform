// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'currency.dart';
import 'sale_reversal_request_reason.dart';
import 'sale_reversal_request_status.dart';
import 'timestamp.dart';

part 'sale_reversal_request.g.dart';

/// Demande d'annulation hors délai (back-office). Jamais de coordonnée de festivalier.
@JsonSerializable()
class SaleReversalRequest {
  const SaleReversalRequest({
    required this.requestId,
    required this.transactionId,
    required this.status,
    required this.reason,
    required this.note,
    required this.refusalReason,
    required this.decidedByName,
    required this.createdAt,
    required this.decidedAt,
    required this.deviceId,
    required this.posId,
    required this.vendorDisplayName,
    required this.amount,
    required this.currency,
    required this.saleRecordedAt,
    required this.reversalTxId,
  });

  factory SaleReversalRequest.fromJson(Map<String, Object?> json) =>
      _$SaleReversalRequestFromJson(json);

  @JsonKey(name: 'request_id')
  final String requestId;
  @JsonKey(name: 'transaction_id')
  final String transactionId;
  final SaleReversalRequestStatus status;
  final SaleReversalRequestReason reason;
  final String? note;

  /// Motif saisi par le superviseur, ou `EVENT_CLOSED` ou `ALREADY_REVERSED` (refus automatique).
  @JsonKey(name: 'refusal_reason')
  final String? refusalReason;
  @JsonKey(name: 'decided_by_name')
  final String? decidedByName;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;
  @JsonKey(name: 'decided_at')
  final DateTime? decidedAt;
  @JsonKey(name: 'device_id')
  final String deviceId;
  @JsonKey(name: 'pos_id')
  final String posId;
  @JsonKey(name: 'vendor_display_name')
  final String vendorDisplayName;
  final Amount amount;
  final Currency currency;
  @JsonKey(name: 'sale_recorded_at')
  final Timestamp saleRecordedAt;

  /// Écriture d'annulation, posée si la demande est `VALIDATED`.
  @JsonKey(name: 'reversal_tx_id')
  final String? reversalTxId;

  Map<String, Object?> toJson() => _$SaleReversalRequestToJson(this);
}

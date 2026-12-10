// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sale_reversal_request_device_view_reason.dart';
import 'sale_reversal_request_status.dart';
import 'timestamp.dart';

part 'sale_reversal_request_device_view.g.dart';

/// Demande d'annulation vue du terminal. Aucun identifiant de personne.
@JsonSerializable()
class SaleReversalRequestDeviceView {
  const SaleReversalRequestDeviceView({
    required this.requestId,
    required this.transactionId,
    required this.status,
    required this.reason,
    required this.note,
    required this.refusalReason,
    required this.decidedByName,
    required this.createdAt,
    required this.decidedAt,
  });

  factory SaleReversalRequestDeviceView.fromJson(Map<String, Object?> json) =>
      _$SaleReversalRequestDeviceViewFromJson(json);

  @JsonKey(name: 'request_id')
  final String requestId;
  @JsonKey(name: 'transaction_id')
  final String transactionId;
  final SaleReversalRequestStatus status;
  final SaleReversalRequestDeviceViewReason reason;
  final String? note;
  @JsonKey(name: 'refusal_reason')
  final String? refusalReason;

  /// Nom du superviseur qui a décidé.
  @JsonKey(name: 'decided_by_name')
  final String? decidedByName;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;
  @JsonKey(name: 'decided_at')
  final DateTime? decidedAt;

  Map<String, Object?> toJson() => _$SaleReversalRequestDeviceViewToJson(this);
}

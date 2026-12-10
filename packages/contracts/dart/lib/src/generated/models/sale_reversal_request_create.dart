// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sale_reversal_request_create_reason.dart';

part 'sale_reversal_request_create.g.dart';

@JsonSerializable()
class SaleReversalRequestCreate {
  const SaleReversalRequestCreate({
    required this.transactionId,
    required this.reason,
    this.note,
    this.vendorSessionId,
  });

  factory SaleReversalRequestCreate.fromJson(Map<String, Object?> json) =>
      _$SaleReversalRequestCreateFromJson(json);

  /// Vente (`PURCHASE`) du terminal dont l'annulation est demandée.
  @JsonKey(name: 'transaction_id')
  final String transactionId;
  final SaleReversalRequestCreateReason reason;

  /// Note libre facultative.
  final String? note;

  /// Session de vendeur ouverte sur ce terminal (sinon `409 VENDOR_SESSION_INVALID`).
  @JsonKey(name: 'vendor_session_id')
  final String? vendorSessionId;

  Map<String, Object?> toJson() => _$SaleReversalRequestCreateToJson(this);
}

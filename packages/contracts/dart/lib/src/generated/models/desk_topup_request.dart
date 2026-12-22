// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'currency.dart';
import 'desk_topup_request_method.dart';
import 'other_method.dart';
import 'other_payment_proof.dart';
import 'tap_input.dart';
import 'timestamp.dart';

part 'desk_topup_request.g.dart';

/// Recharge au guichet (`createDeskTopup`). `method` = `CASH` (espèces) ou `OTHER` (payée hors du système).
/// Règles tenues par le serveur : `other_method` obligatoire si `method = OTHER`, interdit sinon ; `proof`.
/// admis seulement avec `OTHER`, exigé au-delà de `event.other_payment_proof_threshold` ; corps de 3 Mio.
/// au plus.
///
@JsonSerializable()
class DeskTopupRequest {
  const DeskTopupRequest({
    required this.amount,
    required this.currency,
    required this.occurredAt,
    required this.method,
    this.tapId,
    this.tap,
    this.otherMethod,
    this.proof,
    this.cashTendered,
    this.cashSessionId,
  });

  factory DeskTopupRequest.fromJson(Map<String, Object?> json) =>
      _$DeskTopupRequestFromJson(json);

  final Amount amount;
  final Currency currency;
  @JsonKey(name: 'occurred_at')
  final Timestamp occurredAt;
  @JsonKey(name: 'tap_id')
  final int? tapId;
  final TapInput? tap;
  final DeskTopupRequestMethod method;
  @JsonKey(name: 'other_method')
  final OtherMethod? otherMethod;
  final OtherPaymentProof? proof;

  /// Espèces remises (pour calcul du rendu, informatif) ; moyen `CASH` seulement.
  @JsonKey(name: 'cash_tendered')
  final int? cashTendered;

  /// Facultatif. Une recharge `TOPUP_CASH` ou `TOPUP_OTHER` est rattachée à la session `OPEN` du terminal.
  /// (SPECIFICATION §5.3) ; fourni, il DOIT être celle-là (sinon `409 CONFLICT_STATE`).
  ///
  @JsonKey(name: 'cash_session_id')
  final String? cashSessionId;

  Map<String, Object?> toJson() => _$DeskTopupRequestToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'cash_movement.dart';
import 'tap_input.dart';

part 'media_release_request.g.dart';

/// Espèces uniquement (voir `releaseMedia`).
@JsonSerializable()
class MediaReleaseRequest {
  const MediaReleaseRequest({
    this.tapId,
    this.tap,
    this.cashSessionId,
    this.refundDepositBy,
    this.confirmedBreakage,
  });

  factory MediaReleaseRequest.fromJson(Map<String, Object?> json) =>
      _$MediaReleaseRequestFromJson(json);

  @JsonKey(name: 'tap_id')
  final int? tapId;
  final TapInput? tap;

  /// Facultatif. Session de caisse ouverte du terminal, qui reçoit les espèces rendues ; fourni, il DOIT.
  /// être celle-là (sinon `409 CONFLICT_STATE`).
  ///
  @JsonKey(name: 'cash_session_id')
  final String? cashSessionId;
  @JsonKey(name: 'refund_deposit_by')
  final CashMovement? refundDepositBy;

  /// Casse confirmée par le guichet, en UV : le solde payé restant du bracelet. Exigée par le serveur quand un.
  /// solde payé reste (`422 BREAKAGE_CONFIRMATION_REQUIRED`) ; différente du solde réel :.
  /// `409 BREAKAGE_MISMATCH`.
  ///
  @JsonKey(name: 'confirmed_breakage')
  final int? confirmedBreakage;

  Map<String, Object?> toJson() => _$MediaReleaseRequestToJson(this);
}

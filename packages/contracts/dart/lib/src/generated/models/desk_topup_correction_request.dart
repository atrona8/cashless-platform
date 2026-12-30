// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'cash_topup_correction_reason.dart';
import 'currency.dart';
import 'desk_topup_correction_request_mode.dart';
import 'tap_input.dart';
import 'timestamp.dart';

part 'desk_topup_correction_request.g.dart';

/// Demande de `correctDeskTopup`. Règle tenue par le serveur : `corrected_amount` est obligatoire avec.
/// `mode = CORRECT` et interdit avec `mode = CANCEL`.
///
@JsonSerializable()
class DeskTopupCorrectionRequest {
  const DeskTopupCorrectionRequest({
    required this.mode,
    required this.currency,
    required this.reason,
    required this.cashSessionId,
    required this.occurredAt,
    this.correctedAmount,
    this.tapId,
    this.tap,
  });

  factory DeskTopupCorrectionRequest.fromJson(Map<String, Object?> json) =>
      _$DeskTopupCorrectionRequestFromJson(json);

  final DeskTopupCorrectionRequestMode mode;
  @JsonKey(name: 'corrected_amount')
  final Amount? correctedAmount;
  final Currency currency;
  final CashTopupCorrectionReason reason;
  @JsonKey(name: 'tap_id')
  final int? tapId;
  final TapInput? tap;

  /// Session de caisse de la recharge, encore ouverte.
  @JsonKey(name: 'cash_session_id')
  final String cashSessionId;
  @JsonKey(name: 'occurred_at')
  final Timestamp occurredAt;

  Map<String, Object?> toJson() => _$DeskTopupCorrectionRequestToJson(this);
}

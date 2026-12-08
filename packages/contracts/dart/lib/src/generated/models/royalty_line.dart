// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'currency.dart';
import 'royalty_line_status.dart';

part 'royalty_line.g.dart';

/// Ligne de redevance d'un événement clos. Montants en unités mineures de `currency`. `contest_expired` vaut.
/// `true` quand `contest_deadline` est passée. Aucune écriture comptable (ADR-328).
///
@JsonSerializable()
class RoyaltyLine {
  const RoyaltyLine({
    required this.lineId,
    required this.operatorId,
    required this.operatorName,
    required this.eventId,
    required this.eventName,
    required this.currency,
    required this.amountTtc,
    required this.amountHt,
    required this.amountTax,
    required this.status,
    required this.contestExpired,
    required this.blockReason,
    required this.contestReason,
    required this.contestedAt,
    required this.contestDeadline,
    required this.validationNote,
    required this.paidOn,
    required this.paymentReference,
    required this.createdAt,
    required this.updatedAt,
  });

  factory RoyaltyLine.fromJson(Map<String, Object?> json) =>
      _$RoyaltyLineFromJson(json);

  @JsonKey(name: 'line_id')
  final String lineId;
  @JsonKey(name: 'operator_id')
  final String operatorId;
  @JsonKey(name: 'operator_name')
  final String operatorName;
  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'event_name')
  final String eventName;
  final Currency currency;
  @JsonKey(name: 'amount_ttc')
  final Amount amountTtc;
  @JsonKey(name: 'amount_ht')
  final Amount amountHt;
  @JsonKey(name: 'amount_tax')
  final Amount amountTax;
  final RoyaltyLineStatus status;
  @JsonKey(name: 'contest_expired')
  final bool contestExpired;
  @JsonKey(name: 'block_reason')
  final String? blockReason;
  @JsonKey(name: 'contest_reason')
  final String? contestReason;
  @JsonKey(name: 'contested_at')
  final DateTime? contestedAt;
  @JsonKey(name: 'contest_deadline')
  final DateTime? contestDeadline;
  @JsonKey(name: 'validation_note')
  final String? validationNote;
  @JsonKey(name: 'paid_on')
  final DateTime? paidOn;
  @JsonKey(name: 'payment_reference')
  final String? paymentReference;
  @JsonKey(name: 'created_at')
  final DateTime createdAt;
  @JsonKey(name: 'updated_at')
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$RoyaltyLineToJson(this);
}

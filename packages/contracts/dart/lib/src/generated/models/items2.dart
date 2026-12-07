// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'method.dart';
import 'currency.dart';
import 'amount.dart';
import 'timestamp.dart';

part 'items2.g.dart';

@JsonSerializable()
class Items2 {
  const Items2({
    required this.anomalyId,
    required this.topupId,
    required this.eventId,
    required this.method,
    required this.currency,
    required this.amount,
    required this.confirmedAt,
    required this.phoneMasked,
    required this.failureReason,
  });

  factory Items2.fromJson(Map<String, Object?> json) => _$Items2FromJson(json);

  @JsonKey(name: 'anomaly_id')
  final String anomalyId;
  @JsonKey(name: 'topup_id')
  final String topupId;
  @JsonKey(name: 'event_id')
  final String eventId;
  final Method method;
  final Currency currency;
  final Amount amount;
  @JsonKey(name: 'confirmed_at')
  final Timestamp confirmedAt;

  /// Numéro masqué (indicatif, 2 chiffres, `•••`, 4 derniers en groupes).
  @JsonKey(name: 'phone_masked')
  final String? phoneMasked;
  @JsonKey(name: 'failure_reason')
  final String? failureReason;

  Map<String, Object?> toJson() => _$Items2ToJson(this);
}

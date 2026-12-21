// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';
import 'event_topups_chart_period.dart';
import 'failure_reasons.dart';
import 'methods.dart';
import 'online_attempts.dart';
import 'timestamp.dart';

part 'event_topups_chart.g.dart';

/// Recharges d'un événement par moyen (mission 14o, ADR-409).
@JsonSerializable()
class EventTopupsChart {
  const EventTopupsChart({
    required this.eventId,
    required this.currency,
    required this.timezone,
    required this.generatedAt,
    required this.period,
    required this.from,
    required this.to,
    required this.methods,
    required this.onlineAttempts,
    required this.failureReasons,
  });

  factory EventTopupsChart.fromJson(Map<String, Object?> json) =>
      _$EventTopupsChartFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  final Currency currency;

  /// Fuseau IANA de l'événement.
  final String timezone;
  @JsonKey(name: 'generated_at')
  final Timestamp generatedAt;
  final EventTopupsChartPeriod period;

  /// Premier jour lu ; nul pour `EVENT`.
  final DateTime? from;

  /// Dernier jour lu ; nul pour `EVENT`.
  final DateTime? to;

  /// Recharges créditées, par moyen.
  final List<Methods> methods;

  /// Paiements en ligne demandés pendant la période, par moyen et issue.
  @JsonKey(name: 'online_attempts')
  final List<OnlineAttempts> onlineAttempts;

  /// Raisons des paiements en ligne non crédités, de la plus fréquente à la plus rare.
  @JsonKey(name: 'failure_reasons')
  final List<FailureReasons> failureReasons;

  Map<String, Object?> toJson() => _$EventTopupsChartToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'buckets.dart';
import 'currency.dart';
import 'event_activity_chart_granularity.dart';
import 'event_activity_chart_period.dart';
import 'hours_of_day.dart';
import 'sales.dart';
import 'timestamp.dart';
import 'topups.dart';

part 'event_activity_chart.g.dart';

/// Ventes et recharges d'un événement dans le temps (mission 14o, ADR-409).
@JsonSerializable()
class EventActivityChart {
  const EventActivityChart({
    required this.eventId,
    required this.currency,
    required this.timezone,
    required this.generatedAt,
    required this.period,
    required this.from,
    required this.to,
    required this.granularity,
    required this.sales,
    required this.topups,
    required this.buckets,
    required this.hoursOfDay,
  });

  factory EventActivityChart.fromJson(Map<String, Object?> json) =>
      _$EventActivityChartFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  final Currency currency;

  /// Fuseau IANA de l'événement.
  final String timezone;
  @JsonKey(name: 'generated_at')
  final Timestamp generatedAt;
  final EventActivityChartPeriod period;

  /// Premier jour lu ; nul pour `EVENT`.
  final DateTime? from;

  /// Dernier jour lu ; nul pour `EVENT`.
  final DateTime? to;
  final EventActivityChartGranularity granularity;
  final Sales sales;

  /// Recharges créditées ; nul pour un commerçant ou avec `merchant_id`.
  final Topups? topups;

  /// Du plus ancien au plus récent ; les pas sans activité sont à zéro (omis au-delà de 366 jours).
  final List<Buckets> buckets;

  /// Vingt-quatre lignes, ventes de la période selon l'heure locale de la journée.
  @JsonKey(name: 'hours_of_day')
  final List<HoursOfDay> hoursOfDay;

  Map<String, Object?> toJson() => _$EventActivityChartToJson(this);
}

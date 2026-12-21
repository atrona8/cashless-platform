// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'anomalies.dart';
import 'currency.dart';
import 'devices3.dart';
import 'event_field_chart_period.dart';
import 'media3.dart';
import 'sales_by_source.dart';
import 'timestamp.dart';
import 'uv.dart';

part 'event_field_chart.g.dart';

/// Terrain et soldes d'un événement (mission 14o, ADR-409).
@JsonSerializable()
class EventFieldChart {
  const EventFieldChart({
    required this.eventId,
    required this.currency,
    required this.timezone,
    required this.generatedAt,
    required this.period,
    required this.from,
    required this.to,
    required this.uv,
    required this.media,
    required this.devices,
    required this.salesBySource,
    required this.anomalies,
  });

  factory EventFieldChart.fromJson(Map<String, Object?> json) =>
      _$EventFieldChartFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  final Currency currency;

  /// Fuseau IANA de l'événement.
  final String timezone;
  @JsonKey(name: 'generated_at')
  final Timestamp generatedAt;
  final EventFieldChartPeriod period;

  /// Premier jour lu ; nul pour `EVENT`.
  final DateTime? from;

  /// Dernier jour lu ; nul pour `EVENT`.
  final DateTime? to;

  /// UV de tout l'événement ; restantes = vendues + offertes − dépensées + autres mouvements.
  final Uv uv;

  /// Bracelets reliés à un portefeuille de l'événement, par état actuel.
  final List<Media3> media;

  /// Terminaux de l'événement, état actuel.
  final Devices3 devices;

  /// Trois lignes, ventes de la période par mode de synchronisation.
  @JsonKey(name: 'sales_by_source')
  final List<SalesBySource> salesBySource;

  /// Anomalies créées pendant la période, par type.
  final List<Anomalies> anomalies;

  Map<String, Object?> toJson() => _$EventFieldChartToJson(this);
}

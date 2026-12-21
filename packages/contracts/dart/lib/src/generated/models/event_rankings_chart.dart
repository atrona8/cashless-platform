// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';
import 'event_rankings_chart_period.dart';
import 'items3.dart';
import 'merchants.dart';
import 'points_of_sale.dart';
import 'sales_without_items.dart';
import 'timestamp.dart';

part 'event_rankings_chart.g.dart';

/// Classements des ventes d'un événement (mission 14o, ADR-409).
@JsonSerializable()
class EventRankingsChart {
  const EventRankingsChart({
    required this.eventId,
    required this.currency,
    required this.timezone,
    required this.generatedAt,
    required this.period,
    required this.from,
    required this.to,
    required this.merchantsTotal,
    required this.merchants,
    required this.pointsOfSaleTotal,
    required this.pointsOfSale,
    required this.itemsTotal,
    required this.items,
    required this.salesWithoutItems,
  });

  factory EventRankingsChart.fromJson(Map<String, Object?> json) =>
      _$EventRankingsChartFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  final Currency currency;

  /// Fuseau IANA de l'événement.
  final String timezone;
  @JsonKey(name: 'generated_at')
  final Timestamp generatedAt;
  final EventRankingsChartPeriod period;

  /// Premier jour lu ; nul pour `EVENT`.
  final DateTime? from;

  /// Dernier jour lu ; nul pour `EVENT`.
  final DateTime? to;

  /// Nombre de commerçants ayant vendu.
  @JsonKey(name: 'merchants_total')
  final int merchantsTotal;
  final List<Merchants> merchants;

  /// Nombre de points de vente ayant vendu.
  @JsonKey(name: 'points_of_sale_total')
  final int pointsOfSaleTotal;
  @JsonKey(name: 'points_of_sale')
  final List<PointsOfSale> pointsOfSale;

  /// Nombre d'articles vendus (libellé et commerçant).
  @JsonKey(name: 'items_total')
  final int itemsTotal;

  /// Articles au libellé du jour de la vente, regroupés par commerçant.
  final List<Items3> items;

  /// Ventes au montant libre, sans article.
  @JsonKey(name: 'sales_without_items')
  final SalesWithoutItems salesWithoutItems;

  Map<String, Object?> toJson() => _$EventRankingsChartToJson(this);
}

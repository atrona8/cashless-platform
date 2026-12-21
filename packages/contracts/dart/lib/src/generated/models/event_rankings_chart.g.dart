// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_rankings_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EventRankingsChart _$EventRankingsChartFromJson(Map<String, dynamic> json) =>
    EventRankingsChart(
      eventId: json['event_id'] as String,
      currency: json['currency'] as String,
      timezone: json['timezone'] as String,
      generatedAt: DateTime.parse(json['generated_at'] as String),
      period: $enumDecode(_$EventRankingsChartPeriodEnumMap, json['period']),
      from: json['from'] == null
          ? null
          : DateTime.parse(json['from'] as String),
      to: json['to'] == null ? null : DateTime.parse(json['to'] as String),
      merchantsTotal: (json['merchants_total'] as num).toInt(),
      merchants: (json['merchants'] as List<dynamic>)
          .map((e) => Merchants.fromJson(e as Map<String, dynamic>))
          .toList(),
      pointsOfSaleTotal: (json['points_of_sale_total'] as num).toInt(),
      pointsOfSale: (json['points_of_sale'] as List<dynamic>)
          .map((e) => PointsOfSale.fromJson(e as Map<String, dynamic>))
          .toList(),
      itemsTotal: (json['items_total'] as num).toInt(),
      items: (json['items'] as List<dynamic>)
          .map((e) => Items3.fromJson(e as Map<String, dynamic>))
          .toList(),
      salesWithoutItems: SalesWithoutItems.fromJson(
        json['sales_without_items'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$EventRankingsChartToJson(EventRankingsChart instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'currency': instance.currency,
      'timezone': instance.timezone,
      'generated_at': instance.generatedAt.toIso8601String(),
      'period': instance.period,
      'from': instance.from?.toIso8601String(),
      'to': instance.to?.toIso8601String(),
      'merchants_total': instance.merchantsTotal,
      'merchants': instance.merchants,
      'points_of_sale_total': instance.pointsOfSaleTotal,
      'points_of_sale': instance.pointsOfSale,
      'items_total': instance.itemsTotal,
      'items': instance.items,
      'sales_without_items': instance.salesWithoutItems,
    };

const _$EventRankingsChartPeriodEnumMap = {
  EventRankingsChartPeriod.today: 'TODAY',
  EventRankingsChartPeriod.event: 'EVENT',
  EventRankingsChartPeriod.dates: 'DATES',
};

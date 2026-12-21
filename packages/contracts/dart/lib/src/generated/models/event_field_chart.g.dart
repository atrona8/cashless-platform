// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_field_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EventFieldChart _$EventFieldChartFromJson(Map<String, dynamic> json) =>
    EventFieldChart(
      eventId: json['event_id'] as String,
      currency: json['currency'] as String,
      timezone: json['timezone'] as String,
      generatedAt: DateTime.parse(json['generated_at'] as String),
      period: $enumDecode(_$EventFieldChartPeriodEnumMap, json['period']),
      from: json['from'] == null
          ? null
          : DateTime.parse(json['from'] as String),
      to: json['to'] == null ? null : DateTime.parse(json['to'] as String),
      uv: Uv.fromJson(json['uv'] as Map<String, dynamic>),
      media: (json['media'] as List<dynamic>)
          .map((e) => Media3.fromJson(e as Map<String, dynamic>))
          .toList(),
      devices: Devices3.fromJson(json['devices'] as Map<String, dynamic>),
      salesBySource: (json['sales_by_source'] as List<dynamic>)
          .map((e) => SalesBySource.fromJson(e as Map<String, dynamic>))
          .toList(),
      anomalies: (json['anomalies'] as List<dynamic>)
          .map((e) => Anomalies.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$EventFieldChartToJson(EventFieldChart instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'currency': instance.currency,
      'timezone': instance.timezone,
      'generated_at': instance.generatedAt.toIso8601String(),
      'period': instance.period,
      'from': instance.from?.toIso8601String(),
      'to': instance.to?.toIso8601String(),
      'uv': instance.uv,
      'media': instance.media,
      'devices': instance.devices,
      'sales_by_source': instance.salesBySource,
      'anomalies': instance.anomalies,
    };

const _$EventFieldChartPeriodEnumMap = {
  EventFieldChartPeriod.today: 'TODAY',
  EventFieldChartPeriod.event: 'EVENT',
  EventFieldChartPeriod.dates: 'DATES',
};

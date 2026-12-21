// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_activity_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EventActivityChart _$EventActivityChartFromJson(Map<String, dynamic> json) =>
    EventActivityChart(
      eventId: json['event_id'] as String,
      currency: json['currency'] as String,
      timezone: json['timezone'] as String,
      generatedAt: DateTime.parse(json['generated_at'] as String),
      period: $enumDecode(_$EventActivityChartPeriodEnumMap, json['period']),
      from: json['from'] == null
          ? null
          : DateTime.parse(json['from'] as String),
      to: json['to'] == null ? null : DateTime.parse(json['to'] as String),
      granularity: $enumDecode(
        _$EventActivityChartGranularityEnumMap,
        json['granularity'],
      ),
      sales: Sales.fromJson(json['sales'] as Map<String, dynamic>),
      topups: json['topups'] == null
          ? null
          : Topups.fromJson(json['topups'] as Map<String, dynamic>),
      buckets: (json['buckets'] as List<dynamic>)
          .map((e) => Buckets.fromJson(e as Map<String, dynamic>))
          .toList(),
      hoursOfDay: (json['hours_of_day'] as List<dynamic>)
          .map((e) => HoursOfDay.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$EventActivityChartToJson(EventActivityChart instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'currency': instance.currency,
      'timezone': instance.timezone,
      'generated_at': instance.generatedAt.toIso8601String(),
      'period': instance.period,
      'from': instance.from?.toIso8601String(),
      'to': instance.to?.toIso8601String(),
      'granularity': instance.granularity,
      'sales': instance.sales,
      'topups': instance.topups,
      'buckets': instance.buckets,
      'hours_of_day': instance.hoursOfDay,
    };

const _$EventActivityChartPeriodEnumMap = {
  EventActivityChartPeriod.today: 'TODAY',
  EventActivityChartPeriod.event: 'EVENT',
  EventActivityChartPeriod.dates: 'DATES',
};

const _$EventActivityChartGranularityEnumMap = {
  EventActivityChartGranularity.hour: 'HOUR',
  EventActivityChartGranularity.day: 'DAY',
};

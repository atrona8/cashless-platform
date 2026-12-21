// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_topups_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EventTopupsChart _$EventTopupsChartFromJson(Map<String, dynamic> json) =>
    EventTopupsChart(
      eventId: json['event_id'] as String,
      currency: json['currency'] as String,
      timezone: json['timezone'] as String,
      generatedAt: DateTime.parse(json['generated_at'] as String),
      period: $enumDecode(_$EventTopupsChartPeriodEnumMap, json['period']),
      from: json['from'] == null
          ? null
          : DateTime.parse(json['from'] as String),
      to: json['to'] == null ? null : DateTime.parse(json['to'] as String),
      methods: (json['methods'] as List<dynamic>)
          .map((e) => Methods.fromJson(e as Map<String, dynamic>))
          .toList(),
      onlineAttempts: (json['online_attempts'] as List<dynamic>)
          .map((e) => OnlineAttempts.fromJson(e as Map<String, dynamic>))
          .toList(),
      failureReasons: (json['failure_reasons'] as List<dynamic>)
          .map((e) => FailureReasons.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$EventTopupsChartToJson(EventTopupsChart instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'currency': instance.currency,
      'timezone': instance.timezone,
      'generated_at': instance.generatedAt.toIso8601String(),
      'period': instance.period,
      'from': instance.from?.toIso8601String(),
      'to': instance.to?.toIso8601String(),
      'methods': instance.methods,
      'online_attempts': instance.onlineAttempts,
      'failure_reasons': instance.failureReasons,
    };

const _$EventTopupsChartPeriodEnumMap = {
  EventTopupsChartPeriod.today: 'TODAY',
  EventTopupsChartPeriod.event: 'EVENT',
  EventTopupsChartPeriod.dates: 'DATES',
};

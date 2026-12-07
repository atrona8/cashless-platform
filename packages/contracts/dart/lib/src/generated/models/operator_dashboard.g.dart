// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_dashboard.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorDashboard _$OperatorDashboardFromJson(Map<String, dynamic> json) =>
    OperatorDashboard(
      generatedAt: DateTime.parse(json['generated_at'] as String),
      eventsLive: (json['events_live'] as num).toInt(),
      organizersLive: (json['organizers_live'] as num).toInt(),
      topupsToday: (json['topups_today'] as List<dynamic>)
          .map((e) => TopupsToday.fromJson(e as Map<String, dynamic>))
          .toList(),
      devices: Devices2.fromJson(json['devices'] as Map<String, dynamic>),
      payoutsToProcess: PayoutsToProcess.fromJson(
        json['payouts_to_process'] as Map<String, dynamic>,
      ),
      alerts: (json['alerts'] as List<dynamic>)
          .map((e) => Alerts.fromJson(e as Map<String, dynamic>))
          .toList(),
      liveEvents: (json['live_events'] as List<dynamic>)
          .map((e) => LiveEvents.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OperatorDashboardToJson(OperatorDashboard instance) =>
    <String, dynamic>{
      'generated_at': instance.generatedAt.toIso8601String(),
      'events_live': instance.eventsLive,
      'organizers_live': instance.organizersLive,
      'topups_today': instance.topupsToday,
      'devices': instance.devices,
      'payouts_to_process': instance.payoutsToProcess,
      'alerts': instance.alerts,
      'live_events': instance.liveEvents,
    };

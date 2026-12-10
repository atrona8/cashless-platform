// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_overview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformOverview _$PlatformOverviewFromJson(Map<String, dynamic> json) =>
    PlatformOverview(
      pendingApprovals: PendingApprovals.fromJson(
        json['pending_approvals'] as Map<String, dynamic>,
      ),
      openAnomalies: OpenAnomalies.fromJson(
        json['open_anomalies'] as Map<String, dynamic>,
      ),
      closingEvents: ClosingEvents.fromJson(
        json['closing_events'] as Map<String, dynamic>,
      ),
      royalty: (json['royalty'] as List<dynamic>)
          .map((e) => Royalty.fromJson(e as Map<String, dynamic>))
          .toList(),
      operatorsTotal: (json['operators_total'] as num).toInt(),
      truncated: json['truncated'] as bool,
      computedAt: DateTime.parse(json['computed_at'] as String),
    );

Map<String, dynamic> _$PlatformOverviewToJson(PlatformOverview instance) =>
    <String, dynamic>{
      'pending_approvals': instance.pendingApprovals,
      'open_anomalies': instance.openAnomalies,
      'closing_events': instance.closingEvents,
      'royalty': instance.royalty,
      'operators_total': instance.operatorsTotal,
      'truncated': instance.truncated,
      'computed_at': instance.computedAt.toIso8601String(),
    };

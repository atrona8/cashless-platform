// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'audience_stats.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AudienceStats _$AudienceStatsFromJson(Map<String, dynamic> json) =>
    AudienceStats(
      eventId: json['event_id'] as String,
      ageReferenceDate: DateTime.parse(json['age_reference_date'] as String),
      minCellSize: (json['min_cell_size'] as num).toInt(),
      cells: (json['cells'] as List<dynamic>)
          .map((e) => Cells.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$AudienceStatsToJson(AudienceStats instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'age_reference_date': instance.ageReferenceDate.toIso8601String(),
      'min_cell_size': instance.minCellSize,
      'cells': instance.cells,
    };

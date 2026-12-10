// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_anomalies.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenAnomalies _$OpenAnomaliesFromJson(Map<String, dynamic> json) =>
    OpenAnomalies(
      count: (json['count'] as num).toInt(),
      byKind: (json['by_kind'] as List<dynamic>)
          .map((e) => ByKind.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OpenAnomaliesToJson(OpenAnomalies instance) =>
    <String, dynamic>{'count': instance.count, 'by_kind': instance.byKind};

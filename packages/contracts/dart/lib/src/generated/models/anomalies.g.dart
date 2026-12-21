// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'anomalies.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Anomalies _$AnomaliesFromJson(Map<String, dynamic> json) => Anomalies(
  kind: json['kind'] as String,
  open: (json['open'] as num).toInt(),
  resolved: (json['resolved'] as num).toInt(),
);

Map<String, dynamic> _$AnomaliesToJson(Anomalies instance) => <String, dynamic>{
  'kind': instance.kind,
  'open': instance.open,
  'resolved': instance.resolved,
};

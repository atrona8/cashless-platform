// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'closed_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClosedDay _$ClosedDayFromJson(Map<String, dynamic> json) => ClosedDay(
  closedDayId: json['closed_day_id'] as String,
  countryCode: json['country_code'] as String,
  kind: $enumDecode(_$ClosedDayKindEnumMap, json['kind']),
  weekday: (json['weekday'] as num?)?.toInt(),
  monthDay: json['month_day'] as String?,
  onDate: json['on_date'] == null
      ? null
      : DateTime.parse(json['on_date'] as String),
  label: json['label'] as String,
  createdAt: DateTime.parse(json['created_at'] as String),
  operatorId: json['operator_id'] as String?,
);

Map<String, dynamic> _$ClosedDayToJson(ClosedDay instance) => <String, dynamic>{
  'closed_day_id': instance.closedDayId,
  'country_code': instance.countryCode,
  'kind': instance.kind,
  'weekday': instance.weekday,
  'month_day': instance.monthDay,
  'on_date': instance.onDate?.toIso8601String(),
  'label': instance.label,
  'created_at': instance.createdAt.toIso8601String(),
  'operator_id': instance.operatorId,
};

const _$ClosedDayKindEnumMap = {
  ClosedDayKind.weekly: 'WEEKLY',
  ClosedDayKind.fixed: 'FIXED',
  ClosedDayKind.dated: 'DATED',
};

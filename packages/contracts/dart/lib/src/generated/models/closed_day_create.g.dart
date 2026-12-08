// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'closed_day_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClosedDayCreate _$ClosedDayCreateFromJson(Map<String, dynamic> json) =>
    ClosedDayCreate(
      countryCode: json['country_code'] as String,
      kind: $enumDecode(_$ClosedDayKindEnumMap, json['kind']),
      label: json['label'] as String,
      weekday: (json['weekday'] as num?)?.toInt(),
      monthDay: json['month_day'] as String?,
      onDate: json['on_date'] == null
          ? null
          : DateTime.parse(json['on_date'] as String),
    );

Map<String, dynamic> _$ClosedDayCreateToJson(ClosedDayCreate instance) =>
    <String, dynamic>{
      'country_code': instance.countryCode,
      'kind': instance.kind,
      'weekday': instance.weekday,
      'month_day': instance.monthDay,
      'on_date': instance.onDate?.toIso8601String(),
      'label': instance.label,
    };

const _$ClosedDayKindEnumMap = {
  ClosedDayKind.weekly: 'WEEKLY',
  ClosedDayKind.fixed: 'FIXED',
  ClosedDayKind.dated: 'DATED',
};

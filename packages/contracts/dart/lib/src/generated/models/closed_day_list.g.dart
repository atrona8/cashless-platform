// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'closed_day_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClosedDayList _$ClosedDayListFromJson(Map<String, dynamic> json) =>
    ClosedDayList(
      data: (json['data'] as List<dynamic>)
          .map((e) => ClosedDay.fromJson(e as Map<String, dynamic>))
          .toList(),
      missingDatedForYear: json['missing_dated_for_year'] as bool,
    );

Map<String, dynamic> _$ClosedDayListToJson(ClosedDayList instance) =>
    <String, dynamic>{
      'data': instance.data,
      'missing_dated_for_year': instance.missingDatedForYear,
    };

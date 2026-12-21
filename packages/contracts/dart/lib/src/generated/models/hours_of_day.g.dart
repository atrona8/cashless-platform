// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'hours_of_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HoursOfDay _$HoursOfDayFromJson(Map<String, dynamic> json) => HoursOfDay(
  hour: (json['hour'] as num).toInt(),
  salesCount: (json['sales_count'] as num).toInt(),
  salesAmount: (json['sales_amount'] as num).toInt(),
);

Map<String, dynamic> _$HoursOfDayToJson(HoursOfDay instance) =>
    <String, dynamic>{
      'hour': instance.hour,
      'sales_count': instance.salesCount,
      'sales_amount': instance.salesAmount,
    };

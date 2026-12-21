// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'hours_of_day.g.dart';

@JsonSerializable()
class HoursOfDay {
  const HoursOfDay({
    required this.hour,
    required this.salesCount,
    required this.salesAmount,
  });

  factory HoursOfDay.fromJson(Map<String, Object?> json) =>
      _$HoursOfDayFromJson(json);

  final int hour;
  @JsonKey(name: 'sales_count')
  final int salesCount;
  @JsonKey(name: 'sales_amount')
  final int salesAmount;

  Map<String, Object?> toJson() => _$HoursOfDayToJson(this);
}

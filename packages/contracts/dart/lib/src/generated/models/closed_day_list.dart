// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'closed_day.dart';

part 'closed_day_list.g.dart';

@JsonSerializable()
class ClosedDayList {
  const ClosedDayList({required this.data, required this.missingDatedForYear});

  factory ClosedDayList.fromJson(Map<String, Object?> json) =>
      _$ClosedDayListFromJson(json);

  final List<ClosedDay> data;
  @JsonKey(name: 'missing_dated_for_year')
  final bool missingDatedForYear;

  Map<String, Object?> toJson() => _$ClosedDayListToJson(this);
}

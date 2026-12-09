// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'closed_day_kind.dart';

part 'closed_day_create.g.dart';

/// Un seul des champs `weekday`, `month_day`, `on_date`, selon `kind`.
@JsonSerializable()
class ClosedDayCreate {
  const ClosedDayCreate({
    required this.countryCode,
    required this.kind,
    required this.label,
    this.weekday,
    this.monthDay,
    this.onDate,
  });

  factory ClosedDayCreate.fromJson(Map<String, Object?> json) =>
      _$ClosedDayCreateFromJson(json);

  @JsonKey(name: 'country_code')
  final String countryCode;
  final ClosedDayKind kind;
  final int? weekday;
  @JsonKey(name: 'month_day')
  final String? monthDay;
  @JsonKey(name: 'on_date')
  final DateTime? onDate;
  final String label;

  Map<String, Object?> toJson() => _$ClosedDayCreateToJson(this);
}

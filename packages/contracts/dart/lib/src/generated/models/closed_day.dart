// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'closed_day_kind.dart';

part 'closed_day.g.dart';

@JsonSerializable()
class ClosedDay {
  const ClosedDay({
    required this.closedDayId,
    required this.countryCode,
    required this.kind,
    required this.weekday,
    required this.monthDay,
    required this.onDate,
    required this.label,
    required this.createdAt,
    this.operatorId,
  });

  factory ClosedDay.fromJson(Map<String, Object?> json) =>
      _$ClosedDayFromJson(json);

  @JsonKey(name: 'closed_day_id')
  final String closedDayId;
  @JsonKey(name: 'country_code')
  final String countryCode;
  final ClosedDayKind kind;
  final int? weekday;
  @JsonKey(name: 'month_day')
  final String? monthDay;
  @JsonKey(name: 'on_date')
  final DateTime? onDate;
  final String label;
  @JsonKey(name: 'created_at')
  final DateTime createdAt;

  /// Prestataire du jour fermé ; `null` = jour du pays.
  @JsonKey(name: 'operator_id')
  final String? operatorId;

  Map<String, Object?> toJson() => _$ClosedDayToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';

part 'topups_today.g.dart';

@JsonSerializable()
class TopupsToday {
  const TopupsToday({
    required this.currency,
    required this.total,
    required this.app,
  });

  factory TopupsToday.fromJson(Map<String, Object?> json) =>
      _$TopupsTodayFromJson(json);

  final Currency currency;
  final int total;
  final int app;

  Map<String, Object?> toJson() => _$TopupsTodayToJson(this);
}

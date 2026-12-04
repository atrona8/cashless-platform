// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'issuance_coverage_item.dart';

part 'issuance_coverage.g.dart';

/// Couverture de l'émission d'UV par grand livre `PLATFORM` (ADR-313).
@JsonSerializable()
class IssuanceCoverage {
  const IssuanceCoverage({required this.items});

  factory IssuanceCoverage.fromJson(Map<String, Object?> json) =>
      _$IssuanceCoverageFromJson(json);

  final List<IssuanceCoverageItem> items;

  Map<String, Object?> toJson() => _$IssuanceCoverageToJson(this);
}

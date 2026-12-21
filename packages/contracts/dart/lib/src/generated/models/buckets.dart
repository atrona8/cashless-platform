// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'buckets.g.dart';

@JsonSerializable()
class Buckets {
  const Buckets({
    required this.start,
    required this.salesCount,
    required this.salesAmount,
    required this.reversedCount,
    required this.topupsCount,
    required this.topupsAmount,
  });

  factory Buckets.fromJson(Map<String, Object?> json) =>
      _$BucketsFromJson(json);

  /// Début du pas, heure locale de l'événement, sans décalage.
  final String start;
  @JsonKey(name: 'sales_count')
  final int salesCount;
  @JsonKey(name: 'sales_amount')
  final int salesAmount;
  @JsonKey(name: 'reversed_count')
  final int reversedCount;
  @JsonKey(name: 'topups_count')
  final int? topupsCount;
  @JsonKey(name: 'topups_amount')
  final int? topupsAmount;

  Map<String, Object?> toJson() => _$BucketsToJson(this);
}

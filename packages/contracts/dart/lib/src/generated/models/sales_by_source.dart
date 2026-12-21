// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'source.dart';

part 'sales_by_source.g.dart';

@JsonSerializable()
class SalesBySource {
  const SalesBySource({
    required this.source,
    required this.count,
    required this.amount,
  });

  factory SalesBySource.fromJson(Map<String, Object?> json) =>
      _$SalesBySourceFromJson(json);

  final Source source;
  final int count;
  final int amount;

  Map<String, Object?> toJson() => _$SalesBySourceToJson(this);
}

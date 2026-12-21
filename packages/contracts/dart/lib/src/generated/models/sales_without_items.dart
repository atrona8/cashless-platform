// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'sales_without_items.g.dart';

@JsonSerializable()
class SalesWithoutItems {
  const SalesWithoutItems({required this.count, required this.amount});

  factory SalesWithoutItems.fromJson(Map<String, Object?> json) =>
      _$SalesWithoutItemsFromJson(json);

  final int count;
  final int amount;

  Map<String, Object?> toJson() => _$SalesWithoutItemsToJson(this);
}

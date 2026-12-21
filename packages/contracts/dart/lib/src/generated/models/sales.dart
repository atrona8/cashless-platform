// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'sales.g.dart';

@JsonSerializable()
class Sales {
  const Sales({
    required this.count,
    required this.amount,
    required this.averageAmount,
    required this.reversedCount,
    required this.reversedAmount,
  });

  factory Sales.fromJson(Map<String, Object?> json) => _$SalesFromJson(json);

  final int count;
  final int amount;

  /// Panier moyen, arrondi à l'unité ; nul sans vente.
  @JsonKey(name: 'average_amount')
  final int? averageAmount;
  @JsonKey(name: 'reversed_count')
  final int reversedCount;
  @JsonKey(name: 'reversed_amount')
  final int reversedAmount;

  Map<String, Object?> toJson() => _$SalesToJson(this);
}

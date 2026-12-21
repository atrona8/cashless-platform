// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'points_of_sale.g.dart';

@JsonSerializable()
class PointsOfSale {
  const PointsOfSale({
    required this.posId,
    required this.name,
    required this.merchantName,
    required this.salesCount,
    required this.salesAmount,
  });

  factory PointsOfSale.fromJson(Map<String, Object?> json) =>
      _$PointsOfSaleFromJson(json);

  @JsonKey(name: 'pos_id')
  final String? posId;
  final String? name;
  @JsonKey(name: 'merchant_name')
  final String? merchantName;
  @JsonKey(name: 'sales_count')
  final int salesCount;
  @JsonKey(name: 'sales_amount')
  final int salesAmount;

  Map<String, Object?> toJson() => _$PointsOfSaleToJson(this);
}

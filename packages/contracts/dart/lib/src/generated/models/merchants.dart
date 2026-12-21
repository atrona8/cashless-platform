// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'merchants.g.dart';

@JsonSerializable()
class Merchants {
  const Merchants({
    required this.merchantId,
    required this.name,
    required this.salesCount,
    required this.salesAmount,
  });

  factory Merchants.fromJson(Map<String, Object?> json) =>
      _$MerchantsFromJson(json);

  @JsonKey(name: 'merchant_id')
  final String? merchantId;
  final String? name;
  @JsonKey(name: 'sales_count')
  final int salesCount;
  @JsonKey(name: 'sales_amount')
  final int salesAmount;

  Map<String, Object?> toJson() => _$MerchantsToJson(this);
}

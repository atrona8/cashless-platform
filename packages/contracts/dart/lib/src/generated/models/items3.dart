// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'items3.g.dart';

@JsonSerializable()
class Items3 {
  const Items3({
    required this.labelFr,
    required this.labelEn,
    required this.merchantName,
    required this.quantity,
    required this.salesAmount,
  });

  factory Items3.fromJson(Map<String, Object?> json) => _$Items3FromJson(json);

  @JsonKey(name: 'label_fr')
  final String labelFr;
  @JsonKey(name: 'label_en')
  final String labelEn;
  @JsonKey(name: 'merchant_name')
  final String? merchantName;
  final int quantity;
  @JsonKey(name: 'sales_amount')
  final int salesAmount;

  Map<String, Object?> toJson() => _$Items3ToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'timestamp.dart';

part 'purchases.g.dart';

@JsonSerializable()
class Purchases {
  const Purchases({
    required this.otherPaymentId,
    required this.amount,
    required this.createdAt,
  });

  factory Purchases.fromJson(Map<String, Object?> json) =>
      _$PurchasesFromJson(json);

  @JsonKey(name: 'other_payment_id')
  final String otherPaymentId;
  final Amount amount;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;

  Map<String, Object?> toJson() => _$PurchasesToJson(this);
}

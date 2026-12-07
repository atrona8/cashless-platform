// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'total.dart';
import 'items2.dart';

part 'to_refund.g.dart';

@JsonSerializable()
class ToRefund {
  const ToRefund({
    required this.total,
    required this.count,
    required this.items,
  });

  factory ToRefund.fromJson(Map<String, Object?> json) =>
      _$ToRefundFromJson(json);

  final List<Total> total;
  final int count;
  final List<Items2> items;

  Map<String, Object?> toJson() => _$ToRefundToJson(this);
}

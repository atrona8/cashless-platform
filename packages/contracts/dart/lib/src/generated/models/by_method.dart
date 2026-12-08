// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'method.dart';
import 'currency.dart';

part 'by_method.g.dart';

@JsonSerializable()
class ByMethod {
  const ByMethod({
    required this.method,
    required this.currency,
    required this.succeededAmount,
    required this.count,
  });

  factory ByMethod.fromJson(Map<String, Object?> json) =>
      _$ByMethodFromJson(json);

  final Method method;
  final Currency currency;
  @JsonKey(name: 'succeeded_amount')
  final int succeededAmount;
  final int count;

  Map<String, Object?> toJson() => _$ByMethodToJson(this);
}

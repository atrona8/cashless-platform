// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'method2.dart';

part 'methods.g.dart';

@JsonSerializable()
class Methods {
  const Methods({
    required this.method,
    required this.count,
    required this.amount,
  });

  factory Methods.fromJson(Map<String, Object?> json) =>
      _$MethodsFromJson(json);

  final Method2 method;
  final int count;
  final int amount;

  Map<String, Object?> toJson() => _$MethodsToJson(this);
}

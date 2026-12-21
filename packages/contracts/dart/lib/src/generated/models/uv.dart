// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'uv.g.dart';

@JsonSerializable()
class Uv {
  const Uv({
    required this.sold,
    required this.offered,
    required this.spent,
    required this.other,
    required this.remaining,
  });

  factory Uv.fromJson(Map<String, Object?> json) => _$UvFromJson(json);

  final int sold;
  final int offered;
  final int spent;

  /// Frais d'activation, caution, expiration, corrections : solde signé.
  final int other;
  final int remaining;

  Map<String, Object?> toJson() => _$UvToJson(this);
}

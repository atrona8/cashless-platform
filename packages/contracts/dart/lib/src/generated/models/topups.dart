// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'topups.g.dart';

@JsonSerializable()
class Topups {
  const Topups({required this.count, required this.amount});

  factory Topups.fromJson(Map<String, Object?> json) => _$TopupsFromJson(json);

  final int count;
  final int amount;

  Map<String, Object?> toJson() => _$TopupsToJson(this);
}

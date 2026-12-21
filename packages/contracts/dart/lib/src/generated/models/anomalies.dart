// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'anomalies.g.dart';

@JsonSerializable()
class Anomalies {
  const Anomalies({
    required this.kind,
    required this.open,
    required this.resolved,
  });

  factory Anomalies.fromJson(Map<String, Object?> json) =>
      _$AnomaliesFromJson(json);

  final String kind;
  final int open;
  final int resolved;

  Map<String, Object?> toJson() => _$AnomaliesToJson(this);
}

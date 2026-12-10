// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'by_kind.dart';

part 'open_anomalies.g.dart';

@JsonSerializable()
class OpenAnomalies {
  const OpenAnomalies({required this.count, required this.byKind});

  factory OpenAnomalies.fromJson(Map<String, Object?> json) =>
      _$OpenAnomaliesFromJson(json);

  final int count;
  @JsonKey(name: 'by_kind')
  final List<ByKind> byKind;

  Map<String, Object?> toJson() => _$OpenAnomaliesToJson(this);
}

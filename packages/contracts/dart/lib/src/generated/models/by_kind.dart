// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'by_kind.g.dart';

@JsonSerializable()
class ByKind {
  const ByKind({required this.kind, required this.count});

  factory ByKind.fromJson(Map<String, Object?> json) => _$ByKindFromJson(json);

  final String kind;
  final int count;

  Map<String, Object?> toJson() => _$ByKindToJson(this);
}

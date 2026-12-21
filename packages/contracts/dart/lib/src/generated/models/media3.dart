// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'media3.g.dart';

@JsonSerializable()
class Media3 {
  const Media3({required this.status, required this.count});

  factory Media3.fromJson(Map<String, Object?> json) => _$Media3FromJson(json);

  final String status;
  final int count;

  Map<String, Object?> toJson() => _$Media3ToJson(this);
}

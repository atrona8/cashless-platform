// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'devices2.g.dart';

@JsonSerializable()
class Devices2 {
  const Devices2({required this.online, required this.offline});

  factory Devices2.fromJson(Map<String, Object?> json) =>
      _$Devices2FromJson(json);

  final int online;
  final int offline;

  Map<String, Object?> toJson() => _$Devices2ToJson(this);
}

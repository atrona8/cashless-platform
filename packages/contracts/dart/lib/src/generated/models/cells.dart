// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'age_band.dart';
import 'sex.dart';

part 'cells.g.dart';

@JsonSerializable()
class Cells {
  const Cells({
    required this.ageBand,
    required this.sex,
    required this.count,
    required this.masked,
  });

  factory Cells.fromJson(Map<String, Object?> json) => _$CellsFromJson(json);

  @JsonKey(name: 'age_band')
  final AgeBand ageBand;
  final Sex sex;
  final int? count;
  final bool masked;

  Map<String, Object?> toJson() => _$CellsToJson(this);
}

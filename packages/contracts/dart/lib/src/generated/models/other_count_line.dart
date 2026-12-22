// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'other_method.dart';

part 'other_count_line.g.dart';

/// Total déclaré d'un moyen « Autre » au comptage de la caisse (`countCashSession`), à l'aveugle. Un seul par.
/// moyen : le serveur refuse un moyen en double (`422 VALIDATION_FAILED`), `uniqueItems` ne le disant pas.
///
@JsonSerializable()
class OtherCountLine {
  const OtherCountLine({required this.otherMethod, required this.amount});

  factory OtherCountLine.fromJson(Map<String, Object?> json) =>
      _$OtherCountLineFromJson(json);

  @JsonKey(name: 'other_method')
  final OtherMethod otherMethod;
  final int amount;

  Map<String, Object?> toJson() => _$OtherCountLineToJson(this);
}

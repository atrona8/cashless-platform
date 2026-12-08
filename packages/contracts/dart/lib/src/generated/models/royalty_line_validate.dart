// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'royalty_line_validate.g.dart';

@JsonSerializable()
class RoyaltyLineValidate {
  const RoyaltyLineValidate({this.note});

  factory RoyaltyLineValidate.fromJson(Map<String, Object?> json) =>
      _$RoyaltyLineValidateFromJson(json);

  /// Obligatoire pour valider une ligne contestée.
  final String? note;

  Map<String, Object?> toJson() => _$RoyaltyLineValidateToJson(this);
}

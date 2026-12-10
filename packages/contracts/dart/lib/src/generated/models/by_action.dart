// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'by_action.g.dart';

@JsonSerializable()
class ByAction {
  const ByAction({required this.action, required this.count});

  factory ByAction.fromJson(Map<String, Object?> json) =>
      _$ByActionFromJson(json);

  final String action;
  final int count;

  Map<String, Object?> toJson() => _$ByActionToJson(this);
}

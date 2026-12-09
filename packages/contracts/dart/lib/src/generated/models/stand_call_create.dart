// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stand_call_reason.dart';

part 'stand_call_create.g.dart';

@JsonSerializable()
class StandCallCreate {
  const StandCallCreate({required this.reason, this.note});

  factory StandCallCreate.fromJson(Map<String, Object?> json) =>
      _$StandCallCreateFromJson(json);

  final StandCallReason reason;

  /// Note libre facultative.
  final String? note;

  Map<String, Object?> toJson() => _$StandCallCreateToJson(this);
}

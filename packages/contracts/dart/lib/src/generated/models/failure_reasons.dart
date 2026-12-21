// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'failure_reasons.g.dart';

@JsonSerializable()
class FailureReasons {
  const FailureReasons({required this.reason, required this.count});

  factory FailureReasons.fromJson(Map<String, Object?> json) =>
      _$FailureReasonsFromJson(json);

  final String reason;
  final int count;

  Map<String, Object?> toJson() => _$FailureReasonsToJson(this);
}

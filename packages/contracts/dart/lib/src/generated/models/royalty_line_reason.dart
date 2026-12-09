// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'royalty_line_reason.g.dart';

@JsonSerializable()
class RoyaltyLineReason {
  const RoyaltyLineReason({required this.reason});

  factory RoyaltyLineReason.fromJson(Map<String, Object?> json) =>
      _$RoyaltyLineReasonFromJson(json);

  final String reason;

  Map<String, Object?> toJson() => _$RoyaltyLineReasonToJson(this);
}

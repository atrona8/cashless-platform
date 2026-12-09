// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'royalty_contest_delay_set.g.dart';

@JsonSerializable()
class RoyaltyContestDelaySet {
  const RoyaltyContestDelaySet({required this.days});

  factory RoyaltyContestDelaySet.fromJson(Map<String, Object?> json) =>
      _$RoyaltyContestDelaySetFromJson(json);

  final int days;

  Map<String, Object?> toJson() => _$RoyaltyContestDelaySetToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'royalty_contest_delay.g.dart';

@JsonSerializable()
class RoyaltyContestDelay {
  const RoyaltyContestDelay({
    required this.operatorId,
    required this.days,
    required this.provisional,
    required this.confirmBy,
  });

  factory RoyaltyContestDelay.fromJson(Map<String, Object?> json) =>
      _$RoyaltyContestDelayFromJson(json);

  @JsonKey(name: 'operator_id')
  final String operatorId;
  final int days;
  final bool provisional;

  /// Date limite de confirmation de la valeur provisoire (`null` si elle est confirmée).
  @JsonKey(name: 'confirm_by')
  final String? confirmBy;

  Map<String, Object?> toJson() => _$RoyaltyContestDelayToJson(this);
}

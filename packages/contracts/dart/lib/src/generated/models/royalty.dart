// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'royalty_line_status.dart';
import 'currency.dart';

part 'royalty.g.dart';

@JsonSerializable()
class Royalty {
  const Royalty({
    required this.status,
    required this.currency,
    required this.count,
    required this.amountTtc,
  });

  factory Royalty.fromJson(Map<String, Object?> json) =>
      _$RoyaltyFromJson(json);

  final RoyaltyLineStatus status;
  final Currency currency;
  final int count;
  @JsonKey(name: 'amount_ttc')
  final int amountTtc;

  Map<String, Object?> toJson() => _$RoyaltyToJson(this);
}

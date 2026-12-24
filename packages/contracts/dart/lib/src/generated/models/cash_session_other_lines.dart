// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'other_count_line.dart';
import 'other_method.dart';

part 'cash_session_other_lines.g.dart';

@JsonSerializable()
class CashSessionOtherLines {
  const CashSessionOtherLines({
    required this.otherMethod,
    required this.amount,
    this.expectedAmount,
    this.difference,
  });

  factory CashSessionOtherLines.fromJson(Map<String, Object?> json) =>
      _$CashSessionOtherLinesFromJson(json);

  @JsonKey(name: 'other_method')
  final OtherMethod otherMethod;
  final int amount;
  @JsonKey(name: 'expected_amount')
  final int? expectedAmount;
  final int? difference;

  Map<String, Object?> toJson() => _$CashSessionOtherLinesToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'cash_topup_correction.dart';

part 'cash_topup_correction_page.g.dart';

@JsonSerializable()
class CashTopupCorrectionPage {
  const CashTopupCorrectionPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory CashTopupCorrectionPage.fromJson(Map<String, Object?> json) =>
      _$CashTopupCorrectionPageFromJson(json);

  final List<CashTopupCorrection> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$CashTopupCorrectionPageToJson(this);
}

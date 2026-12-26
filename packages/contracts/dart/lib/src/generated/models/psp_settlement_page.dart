// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'psp_settlement.dart';

part 'psp_settlement_page.g.dart';

@JsonSerializable()
class PspSettlementPage {
  const PspSettlementPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory PspSettlementPage.fromJson(Map<String, Object?> json) =>
      _$PspSettlementPageFromJson(json);

  final List<PspSettlement> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$PspSettlementPageToJson(this);
}

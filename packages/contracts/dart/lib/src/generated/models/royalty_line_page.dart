// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'royalty_line.dart';

part 'royalty_line_page.g.dart';

@JsonSerializable()
class RoyaltyLinePage {
  const RoyaltyLinePage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory RoyaltyLinePage.fromJson(Map<String, Object?> json) =>
      _$RoyaltyLinePageFromJson(json);

  final List<RoyaltyLine> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$RoyaltyLinePageToJson(this);
}

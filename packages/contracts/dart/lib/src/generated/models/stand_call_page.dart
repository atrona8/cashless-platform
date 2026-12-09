// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stand_call.dart';

part 'stand_call_page.g.dart';

@JsonSerializable()
class StandCallPage {
  const StandCallPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory StandCallPage.fromJson(Map<String, Object?> json) =>
      _$StandCallPageFromJson(json);

  final List<StandCall> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$StandCallPageToJson(this);
}

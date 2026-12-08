// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'merchant_event.dart';

part 'merchant_event_page.g.dart';

@JsonSerializable()
class MerchantEventPage {
  const MerchantEventPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory MerchantEventPage.fromJson(Map<String, Object?> json) =>
      _$MerchantEventPageFromJson(json);

  final List<MerchantEvent> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$MerchantEventPageToJson(this);
}

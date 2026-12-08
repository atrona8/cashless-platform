// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'blocked_vendor.dart';

part 'blocked_vendor_page.g.dart';

@JsonSerializable()
class BlockedVendorPage {
  const BlockedVendorPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory BlockedVendorPage.fromJson(Map<String, Object?> json) =>
      _$BlockedVendorPageFromJson(json);

  final List<BlockedVendor> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$BlockedVendorPageToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'platform_admin.dart';

part 'platform_admin_page.g.dart';

@JsonSerializable()
class PlatformAdminPage {
  const PlatformAdminPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory PlatformAdminPage.fromJson(Map<String, Object?> json) =>
      _$PlatformAdminPageFromJson(json);

  final List<PlatformAdmin> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$PlatformAdminPageToJson(this);
}

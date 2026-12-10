// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'merchant_admin.dart';

part 'merchant_admin_page.g.dart';

@JsonSerializable()
class MerchantAdminPage {
  const MerchantAdminPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory MerchantAdminPage.fromJson(Map<String, Object?> json) =>
      _$MerchantAdminPageFromJson(json);

  final List<MerchantAdmin> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$MerchantAdminPageToJson(this);
}

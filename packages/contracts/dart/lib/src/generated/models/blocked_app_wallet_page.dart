// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'blocked_app_wallet.dart';

part 'blocked_app_wallet_page.g.dart';

@JsonSerializable()
class BlockedAppWalletPage {
  const BlockedAppWalletPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory BlockedAppWalletPage.fromJson(Map<String, Object?> json) =>
      _$BlockedAppWalletPageFromJson(json);

  final List<BlockedAppWallet> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$BlockedAppWalletPageToJson(this);
}

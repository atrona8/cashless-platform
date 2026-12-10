// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'blocked_app_wallet_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BlockedAppWalletPage _$BlockedAppWalletPageFromJson(
  Map<String, dynamic> json,
) => BlockedAppWalletPage(
  data: (json['data'] as List<dynamic>)
      .map((e) => BlockedAppWallet.fromJson(e as Map<String, dynamic>))
      .toList(),
  hasMore: json['has_more'] as bool,
  nextCursor: json['next_cursor'] as String?,
);

Map<String, dynamic> _$BlockedAppWalletPageToJson(
  BlockedAppWalletPage instance,
) => <String, dynamic>{
  'data': instance.data,
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
};

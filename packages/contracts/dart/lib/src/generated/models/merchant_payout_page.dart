// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'merchant_payout.dart';

part 'merchant_payout_page.g.dart';

@JsonSerializable()
class MerchantPayoutPage {
  const MerchantPayoutPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory MerchantPayoutPage.fromJson(Map<String, Object?> json) =>
      _$MerchantPayoutPageFromJson(json);

  final List<MerchantPayout> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$MerchantPayoutPageToJson(this);
}

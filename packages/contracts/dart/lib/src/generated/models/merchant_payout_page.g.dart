// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_payout_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantPayoutPage _$MerchantPayoutPageFromJson(Map<String, dynamic> json) =>
    MerchantPayoutPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => MerchantPayout.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$MerchantPayoutPageToJson(MerchantPayoutPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

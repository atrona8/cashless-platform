// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_event_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantEventPage _$MerchantEventPageFromJson(Map<String, dynamic> json) =>
    MerchantEventPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => MerchantEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$MerchantEventPageToJson(MerchantEventPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

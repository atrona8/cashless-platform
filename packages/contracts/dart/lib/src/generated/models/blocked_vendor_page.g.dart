// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'blocked_vendor_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BlockedVendorPage _$BlockedVendorPageFromJson(Map<String, dynamic> json) =>
    BlockedVendorPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => BlockedVendor.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$BlockedVendorPageToJson(BlockedVendorPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

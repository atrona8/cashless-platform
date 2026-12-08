// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'royalty_line_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoyaltyLinePage _$RoyaltyLinePageFromJson(Map<String, dynamic> json) =>
    RoyaltyLinePage(
      data: (json['data'] as List<dynamic>)
          .map((e) => RoyaltyLine.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$RoyaltyLinePageToJson(RoyaltyLinePage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

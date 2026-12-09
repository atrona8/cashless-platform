// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stand_call_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StandCallPage _$StandCallPageFromJson(Map<String, dynamic> json) =>
    StandCallPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => StandCall.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$StandCallPageToJson(StandCallPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

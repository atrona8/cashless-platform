// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_admin_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformAdminPage _$PlatformAdminPageFromJson(Map<String, dynamic> json) =>
    PlatformAdminPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => PlatformAdmin.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$PlatformAdminPageToJson(PlatformAdminPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

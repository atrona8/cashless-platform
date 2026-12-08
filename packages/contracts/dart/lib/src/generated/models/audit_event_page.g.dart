// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'audit_event_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AuditEventPage _$AuditEventPageFromJson(Map<String, dynamic> json) =>
    AuditEventPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => AuditEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$AuditEventPageToJson(AuditEventPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

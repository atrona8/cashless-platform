// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'staff_notification_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StaffNotificationPage _$StaffNotificationPageFromJson(
  Map<String, dynamic> json,
) => StaffNotificationPage(
  data: (json['data'] as List<dynamic>)
      .map((e) => StaffNotification.fromJson(e as Map<String, dynamic>))
      .toList(),
  hasMore: json['has_more'] as bool,
  nextCursor: json['next_cursor'] as String?,
);

Map<String, dynamic> _$StaffNotificationPageToJson(
  StaffNotificationPage instance,
) => <String, dynamic>{
  'data': instance.data,
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
};

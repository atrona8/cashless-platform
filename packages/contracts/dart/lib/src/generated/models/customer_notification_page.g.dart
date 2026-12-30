// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_notification_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerNotificationPage _$CustomerNotificationPageFromJson(
  Map<String, dynamic> json,
) => CustomerNotificationPage(
  data: (json['data'] as List<dynamic>)
      .map((e) => CustomerNotification.fromJson(e as Map<String, dynamic>))
      .toList(),
  hasMore: json['has_more'] as bool,
  nextCursor: json['next_cursor'] as String?,
);

Map<String, dynamic> _$CustomerNotificationPageToJson(
  CustomerNotificationPage instance,
) => <String, dynamic>{
  'data': instance.data,
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
};

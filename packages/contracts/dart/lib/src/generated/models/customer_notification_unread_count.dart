// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'customer_notification_unread_count.g.dart';

@JsonSerializable()
class CustomerNotificationUnreadCount {
  const CustomerNotificationUnreadCount({required this.count});

  factory CustomerNotificationUnreadCount.fromJson(Map<String, Object?> json) =>
      _$CustomerNotificationUnreadCountFromJson(json);

  final int count;

  Map<String, Object?> toJson() =>
      _$CustomerNotificationUnreadCountToJson(this);
}

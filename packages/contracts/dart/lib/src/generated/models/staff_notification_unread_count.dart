// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'staff_notification_unread_count.g.dart';

@JsonSerializable()
class StaffNotificationUnreadCount {
  const StaffNotificationUnreadCount({required this.count});

  factory StaffNotificationUnreadCount.fromJson(Map<String, Object?> json) =>
      _$StaffNotificationUnreadCountFromJson(json);

  final int count;

  Map<String, Object?> toJson() => _$StaffNotificationUnreadCountToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'currency.dart';
import 'customer_notification_kind.dart';
import 'timestamp.dart';

part 'customer_notification.g.dart';

/// Ligne de la liste du festivalier ; ni solde, ni nom, ni lien.
@JsonSerializable()
class CustomerNotification {
  const CustomerNotification({
    required this.id,
    required this.kind,
    required this.eventId,
    required this.eventName,
    required this.oldAmount,
    required this.newAmount,
    required this.currency,
    required this.title,
    required this.body,
    required this.createdAt,
    required this.readAt,
  });

  factory CustomerNotification.fromJson(Map<String, Object?> json) =>
      _$CustomerNotificationFromJson(json);

  final String id;
  final CustomerNotificationKind kind;
  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'event_name')
  final String eventName;
  @JsonKey(name: 'old_amount')
  final Amount oldAmount;

  /// Nul quand la recharge est annulée.
  @JsonKey(name: 'new_amount')
  final int? newAmount;
  final Currency currency;
  final String title;
  final String body;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;
  @JsonKey(name: 'read_at')
  final DateTime? readAt;

  Map<String, Object?> toJson() => _$CustomerNotificationToJson(this);
}

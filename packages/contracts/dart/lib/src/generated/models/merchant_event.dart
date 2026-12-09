// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'event_status.dart';

part 'merchant_event.g.dart';

/// Événement auquel un commerçant participe (lecture, espace du commerçant). Aucune donnée financière.
@JsonSerializable()
class MerchantEvent {
  const MerchantEvent({
    required this.eventId,
    required this.participationId,
    required this.name,
    required this.status,
    required this.startsAt,
    required this.endsAt,
    required this.timezone,
  });

  factory MerchantEvent.fromJson(Map<String, Object?> json) =>
      _$MerchantEventFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'participation_id')
  final String participationId;
  final String name;
  final EventStatus status;
  @JsonKey(name: 'starts_at')
  final DateTime? startsAt;
  @JsonKey(name: 'ends_at')
  final DateTime? endsAt;

  /// Fuseau IANA de l'événement.
  final String? timezone;

  Map<String, Object?> toJson() => _$MerchantEventToJson(this);
}

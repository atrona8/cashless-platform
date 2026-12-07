// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'alerts.dart';
import 'devices2.dart';
import 'live_events.dart';
import 'payouts_to_process.dart';
import 'timestamp.dart';
import 'topups_today.dart';

part 'operator_dashboard.g.dart';

/// Indicateurs approchés du prestataire (14f), calculés à la lecture. Montants en unités mineures, par devise.
///
@JsonSerializable()
class OperatorDashboard {
  const OperatorDashboard({
    required this.generatedAt,
    required this.eventsLive,
    required this.organizersLive,
    required this.topupsToday,
    required this.devices,
    required this.payoutsToProcess,
    required this.alerts,
    required this.liveEvents,
  });

  factory OperatorDashboard.fromJson(Map<String, Object?> json) =>
      _$OperatorDashboardFromJson(json);

  @JsonKey(name: 'generated_at')
  final Timestamp generatedAt;
  @JsonKey(name: 'events_live')
  final int eventsLive;
  @JsonKey(name: 'organizers_live')
  final int organizersLive;

  /// Achats du jour par devise ; `app` = part faite par l'application cliente.
  @JsonKey(name: 'topups_today')
  final List<TopupsToday> topupsToday;
  final Devices2 devices;
  @JsonKey(name: 'payouts_to_process')
  final PayoutsToProcess payoutsToProcess;
  final List<Alerts> alerts;
  @JsonKey(name: 'live_events')
  final List<LiveEvents> liveEvents;

  Map<String, Object?> toJson() => _$OperatorDashboardToJson(this);
}

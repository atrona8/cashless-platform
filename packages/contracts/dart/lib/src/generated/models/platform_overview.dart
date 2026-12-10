// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'closing_events.dart';
import 'open_anomalies.dart';
import 'pending_approvals.dart';
import 'royalty.dart';
import 'timestamp.dart';

part 'platform_overview.g.dart';

/// Agrégats de la plateforme (PLT-01), lus prestataire par prestataire (200 au plus).
@JsonSerializable()
class PlatformOverview {
  const PlatformOverview({
    required this.pendingApprovals,
    required this.openAnomalies,
    required this.closingEvents,
    required this.royalty,
    required this.operatorsTotal,
    required this.truncated,
    required this.computedAt,
  });

  factory PlatformOverview.fromJson(Map<String, Object?> json) =>
      _$PlatformOverviewFromJson(json);

  @JsonKey(name: 'pending_approvals')
  final PendingApprovals pendingApprovals;
  @JsonKey(name: 'open_anomalies')
  final OpenAnomalies openAnomalies;
  @JsonKey(name: 'closing_events')
  final ClosingEvents closingEvents;
  final List<Royalty> royalty;
  @JsonKey(name: 'operators_total')
  final int operatorsTotal;

  /// `true` si la plateforme compte plus de 200 prestataires : les agrégats ne portent que sur les 200 premiers.
  final bool truncated;
  @JsonKey(name: 'computed_at')
  final Timestamp computedAt;

  Map<String, Object?> toJson() => _$PlatformOverviewToJson(this);
}

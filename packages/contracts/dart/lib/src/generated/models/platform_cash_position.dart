// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';
import 'platform_cash_event.dart';

part 'platform_cash_position.g.dart';

/// Argent détenu par la plateforme (ADR-313), par devise.
@JsonSerializable()
class PlatformCashPosition {
  const PlatformCashPosition({
    required this.currency,
    required this.total,
    required this.events,
  });

  factory PlatformCashPosition.fromJson(Map<String, Object?> json) =>
      _$PlatformCashPositionFromJson(json);

  final Currency currency;
  final int total;
  final List<PlatformCashEvent> events;

  Map<String, Object?> toJson() => _$PlatformCashPositionToJson(this);
}

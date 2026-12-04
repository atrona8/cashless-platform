// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'platform_cash_account.dart';

part 'platform_cash_event.g.dart';

@JsonSerializable()
class PlatformCashEvent {
  const PlatformCashEvent({
    required this.eventId,
    required this.ledgerId,
    required this.operatorId,
    required this.accounts,
  });

  factory PlatformCashEvent.fromJson(Map<String, Object?> json) =>
      _$PlatformCashEventFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'ledger_id')
  final String ledgerId;
  @JsonKey(name: 'operator_id')
  final String operatorId;
  final List<PlatformCashAccount> accounts;

  Map<String, Object?> toJson() => _$PlatformCashEventToJson(this);
}

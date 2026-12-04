// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';

part 'issuance_coverage_item.g.dart';

@JsonSerializable()
class IssuanceCoverageItem {
  const IssuanceCoverageItem({
    required this.ledgerId,
    required this.eventId,
    required this.currency,
    required this.converted,
    required this.issued,
    required this.walletsPaid,
    required this.gap,
  });

  factory IssuanceCoverageItem.fromJson(Map<String, Object?> json) =>
      _$IssuanceCoverageItemFromJson(json);

  @JsonKey(name: 'ledger_id')
  final String ledgerId;
  @JsonKey(name: 'event_id')
  final String eventId;
  final Currency currency;
  final int converted;
  final int issued;
  @JsonKey(name: 'wallets_paid')
  final int walletsPaid;
  final int gap;

  Map<String, Object?> toJson() => _$IssuanceCoverageItemToJson(this);
}

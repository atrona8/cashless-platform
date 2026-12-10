// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';
import 'signed_amount.dart';
import 'timestamp.dart';

part 'event_suspense_balance.g.dart';

/// Solde du compte d'attente (`S-ATTENTE`) du grand livre d'un événement.
@JsonSerializable()
class EventSuspenseBalance {
  const EventSuspenseBalance({
    required this.eventId,
    required this.ledgerId,
    required this.currency,
    required this.accountCode,
    required this.balance,
    required this.isZero,
    required this.asOf,
  });

  factory EventSuspenseBalance.fromJson(Map<String, Object?> json) =>
      _$EventSuspenseBalanceFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'ledger_id')
  final String ledgerId;
  final Currency currency;
  @JsonKey(name: 'account_code')
  final String accountCode;
  final SignedAmount balance;
  @JsonKey(name: 'is_zero')
  final bool isZero;
  @JsonKey(name: 'as_of')
  final Timestamp asOf;

  Map<String, Object?> toJson() => _$EventSuspenseBalanceToJson(this);
}

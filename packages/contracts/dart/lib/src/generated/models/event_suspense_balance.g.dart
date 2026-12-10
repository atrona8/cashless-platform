// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_suspense_balance.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EventSuspenseBalance _$EventSuspenseBalanceFromJson(
  Map<String, dynamic> json,
) => EventSuspenseBalance(
  eventId: json['event_id'] as String,
  ledgerId: json['ledger_id'] as String,
  currency: json['currency'] as String,
  accountCode: json['account_code'] as String,
  balance: (json['balance'] as num).toInt(),
  isZero: json['is_zero'] as bool,
  asOf: DateTime.parse(json['as_of'] as String),
);

Map<String, dynamic> _$EventSuspenseBalanceToJson(
  EventSuspenseBalance instance,
) => <String, dynamic>{
  'event_id': instance.eventId,
  'ledger_id': instance.ledgerId,
  'currency': instance.currency,
  'account_code': instance.accountCode,
  'balance': instance.balance,
  'is_zero': instance.isZero,
  'as_of': instance.asOf.toIso8601String(),
};

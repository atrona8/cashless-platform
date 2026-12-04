// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_cash_event.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformCashEvent _$PlatformCashEventFromJson(Map<String, dynamic> json) =>
    PlatformCashEvent(
      eventId: json['event_id'] as String,
      ledgerId: json['ledger_id'] as String,
      operatorId: json['operator_id'] as String,
      accounts: (json['accounts'] as List<dynamic>)
          .map((e) => PlatformCashAccount.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PlatformCashEventToJson(PlatformCashEvent instance) =>
    <String, dynamic>{
      'event_id': instance.eventId,
      'ledger_id': instance.ledgerId,
      'operator_id': instance.operatorId,
      'accounts': instance.accounts,
    };

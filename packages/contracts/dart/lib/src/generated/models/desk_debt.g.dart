// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_debt.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskDebt _$DeskDebtFromJson(Map<String, dynamic> json) => DeskDebt(
  ledgerId: json['ledger_id'] as String,
  eventId: json['event_id'] as String,
  deskHolderId: json['desk_holder_id'] as String?,
  inCashDesks: (json['in_cash_desks'] as num).toInt(),
  inTransit: (json['in_transit'] as num).toInt(),
  deposited: (json['deposited'] as num).toInt(),
  writtenOff: (json['written_off'] as num).toInt(),
  outstanding: (json['outstanding'] as num).toInt(),
  currency: json['currency'] as String,
  writeoffOpensAt: json['writeoff_opens_at'] == null
      ? null
      : DateTime.parse(json['writeoff_opens_at'] as String),
);

Map<String, dynamic> _$DeskDebtToJson(DeskDebt instance) => <String, dynamic>{
  'ledger_id': instance.ledgerId,
  'event_id': instance.eventId,
  'desk_holder_id': instance.deskHolderId,
  'in_cash_desks': instance.inCashDesks,
  'in_transit': instance.inTransit,
  'deposited': instance.deposited,
  'written_off': instance.writtenOff,
  'outstanding': instance.outstanding,
  'currency': instance.currency,
  'writeoff_opens_at': instance.writeoffOpensAt?.toIso8601String(),
};

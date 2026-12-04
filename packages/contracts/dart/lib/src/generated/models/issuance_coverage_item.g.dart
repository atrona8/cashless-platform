// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'issuance_coverage_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IssuanceCoverageItem _$IssuanceCoverageItemFromJson(
  Map<String, dynamic> json,
) => IssuanceCoverageItem(
  ledgerId: json['ledger_id'] as String,
  eventId: json['event_id'] as String,
  currency: json['currency'] as String,
  converted: (json['converted'] as num).toInt(),
  issued: (json['issued'] as num).toInt(),
  walletsPaid: (json['wallets_paid'] as num).toInt(),
  gap: (json['gap'] as num).toInt(),
);

Map<String, dynamic> _$IssuanceCoverageItemToJson(
  IssuanceCoverageItem instance,
) => <String, dynamic>{
  'ledger_id': instance.ledgerId,
  'event_id': instance.eventId,
  'currency': instance.currency,
  'converted': instance.converted,
  'issued': instance.issued,
  'wallets_paid': instance.walletsPaid,
  'gap': instance.gap,
};

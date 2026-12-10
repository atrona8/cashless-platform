// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'royalty.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Royalty _$RoyaltyFromJson(Map<String, dynamic> json) => Royalty(
  status: $enumDecode(_$RoyaltyLineStatusEnumMap, json['status']),
  currency: json['currency'] as String,
  count: (json['count'] as num).toInt(),
  amountTtc: (json['amount_ttc'] as num).toInt(),
);

Map<String, dynamic> _$RoyaltyToJson(Royalty instance) => <String, dynamic>{
  'status': instance.status,
  'currency': instance.currency,
  'count': instance.count,
  'amount_ttc': instance.amountTtc,
};

const _$RoyaltyLineStatusEnumMap = {
  RoyaltyLineStatus.toValidate: 'TO_VALIDATE',
  RoyaltyLineStatus.toPay: 'TO_PAY',
  RoyaltyLineStatus.paid: 'PAID',
  RoyaltyLineStatus.blocked: 'BLOCKED',
  RoyaltyLineStatus.contested: 'CONTESTED',
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'anomaly_resolution_debit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AnomalyResolutionDebit _$AnomalyResolutionDebitFromJson(
  Map<String, dynamic> json,
) => AnomalyResolutionDebit(
  party: $enumDecode(_$AnomalyResolutionDebitPartyEnumMap, json['party']),
  amount: (json['amount'] as num).toInt(),
);

Map<String, dynamic> _$AnomalyResolutionDebitToJson(
  AnomalyResolutionDebit instance,
) => <String, dynamic>{'party': instance.party, 'amount': instance.amount};

const _$AnomalyResolutionDebitPartyEnumMap = {
  AnomalyResolutionDebitParty.wallet: 'WALLET',
  AnomalyResolutionDebitParty.valueOperator: 'OPERATOR',
  AnomalyResolutionDebitParty.organizer: 'ORGANIZER',
  AnomalyResolutionDebitParty.merchant: 'MERCHANT',
};

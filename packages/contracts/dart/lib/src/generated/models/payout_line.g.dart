// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payout_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayoutLine _$PayoutLineFromJson(Map<String, dynamic> json) => PayoutLine(
  amount: (json['amount'] as num).toInt(),
  currency: json['currency'] as String,
  method: $enumDecode(_$PayoutLineMethodEnumMap, json['method']),
  beneficiaryPartyId: json['beneficiary_party_id'] as String?,
  beneficiaryKind: $enumDecodeNullable(
    _$PayoutLineBeneficiaryKindEnumMap,
    json['beneficiary_kind'],
  ),
  msisdn: json['msisdn'] as String?,
  iban: json['iban'] as String?,
);

Map<String, dynamic> _$PayoutLineToJson(PayoutLine instance) =>
    <String, dynamic>{
      'beneficiary_party_id': instance.beneficiaryPartyId,
      'beneficiary_kind': instance.beneficiaryKind,
      'amount': instance.amount,
      'currency': instance.currency,
      'method': instance.method,
      'msisdn': instance.msisdn,
      'iban': instance.iban,
    };

const _$PayoutLineMethodEnumMap = {
  PayoutLineMethod.bankTransfer: 'BANK_TRANSFER',
  PayoutLineMethod.wave: 'WAVE',
  PayoutLineMethod.orangeMoney: 'ORANGE_MONEY',
  PayoutLineMethod.cash: 'CASH',
};

const _$PayoutLineBeneficiaryKindEnumMap = {
  PayoutLineBeneficiaryKind.legal: 'LEGAL',
};

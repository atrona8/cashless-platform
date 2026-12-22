// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cash_session_other_lines.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CashSessionOtherLines _$CashSessionOtherLinesFromJson(
  Map<String, dynamic> json,
) => CashSessionOtherLines(
  otherMethod: $enumDecode(_$OtherMethodEnumMap, json['other_method']),
  amount: (json['amount'] as num).toInt(),
  expectedAmount: (json['expected_amount'] as num?)?.toInt(),
  difference: (json['difference'] as num?)?.toInt(),
);

Map<String, dynamic> _$CashSessionOtherLinesToJson(
  CashSessionOtherLines instance,
) => <String, dynamic>{
  'other_method': instance.otherMethod,
  'amount': instance.amount,
  'expected_amount': instance.expectedAmount,
  'difference': instance.difference,
};

const _$OtherMethodEnumMap = {
  OtherMethod.wave: 'WAVE',
  OtherMethod.orangeMoney: 'ORANGE_MONEY',
  OtherMethod.cardTpe: 'CARD_TPE',
  OtherMethod.bankTransfer: 'BANK_TRANSFER',
  OtherMethod.other: 'OTHER',
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'other_count_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OtherCountLine _$OtherCountLineFromJson(Map<String, dynamic> json) =>
    OtherCountLine(
      otherMethod: $enumDecode(_$OtherMethodEnumMap, json['other_method']),
      amount: (json['amount'] as num).toInt(),
    );

Map<String, dynamic> _$OtherCountLineToJson(OtherCountLine instance) =>
    <String, dynamic>{
      'other_method': instance.otherMethod,
      'amount': instance.amount,
    };

const _$OtherMethodEnumMap = {
  OtherMethod.wave: 'WAVE',
  OtherMethod.orangeMoney: 'ORANGE_MONEY',
  OtherMethod.cardTpe: 'CARD_TPE',
  OtherMethod.bankTransfer: 'BANK_TRANSFER',
  OtherMethod.other: 'OTHER',
};

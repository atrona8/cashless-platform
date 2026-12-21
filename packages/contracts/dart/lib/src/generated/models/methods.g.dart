// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'methods.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Methods _$MethodsFromJson(Map<String, dynamic> json) => Methods(
  method: $enumDecode(_$Method2EnumMap, json['method']),
  count: (json['count'] as num).toInt(),
  amount: (json['amount'] as num).toInt(),
);

Map<String, dynamic> _$MethodsToJson(Methods instance) => <String, dynamic>{
  'method': instance.method,
  'count': instance.count,
  'amount': instance.amount,
};

const _$Method2EnumMap = {
  Method2.cash: 'CASH',
  Method2.wave: 'WAVE',
  Method2.orangeMoney: 'ORANGE_MONEY',
  Method2.card: 'CARD',
  Method2.other: 'OTHER',
};

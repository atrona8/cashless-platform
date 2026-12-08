// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'by_method.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ByMethod _$ByMethodFromJson(Map<String, dynamic> json) => ByMethod(
  method: $enumDecode(_$MethodEnumMap, json['method']),
  currency: json['currency'] as String,
  succeededAmount: (json['succeeded_amount'] as num).toInt(),
  count: (json['count'] as num).toInt(),
);

Map<String, dynamic> _$ByMethodToJson(ByMethod instance) => <String, dynamic>{
  'method': instance.method,
  'currency': instance.currency,
  'succeeded_amount': instance.succeededAmount,
  'count': instance.count,
};

const _$MethodEnumMap = {
  Method.wave: 'WAVE',
  Method.orangeMoney: 'ORANGE_MONEY',
  Method.card: 'CARD',
};

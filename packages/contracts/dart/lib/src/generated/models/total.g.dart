// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'total.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Total _$TotalFromJson(Map<String, dynamic> json) => Total(
  currency: json['currency'] as String,
  amount: (json['amount'] as num).toInt(),
);

Map<String, dynamic> _$TotalToJson(Total instance) => <String, dynamic>{
  'currency': instance.currency,
  'amount': instance.amount,
};

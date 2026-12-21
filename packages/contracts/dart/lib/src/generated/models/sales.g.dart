// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Sales _$SalesFromJson(Map<String, dynamic> json) => Sales(
  count: (json['count'] as num).toInt(),
  amount: (json['amount'] as num).toInt(),
  averageAmount: (json['average_amount'] as num?)?.toInt(),
  reversedCount: (json['reversed_count'] as num).toInt(),
  reversedAmount: (json['reversed_amount'] as num).toInt(),
);

Map<String, dynamic> _$SalesToJson(Sales instance) => <String, dynamic>{
  'count': instance.count,
  'amount': instance.amount,
  'average_amount': instance.averageAmount,
  'reversed_count': instance.reversedCount,
  'reversed_amount': instance.reversedAmount,
};

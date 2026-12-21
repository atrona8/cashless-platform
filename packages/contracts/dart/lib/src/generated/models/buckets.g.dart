// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'buckets.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Buckets _$BucketsFromJson(Map<String, dynamic> json) => Buckets(
  start: json['start'] as String,
  salesCount: (json['sales_count'] as num).toInt(),
  salesAmount: (json['sales_amount'] as num).toInt(),
  reversedCount: (json['reversed_count'] as num).toInt(),
  topupsCount: (json['topups_count'] as num?)?.toInt(),
  topupsAmount: (json['topups_amount'] as num?)?.toInt(),
);

Map<String, dynamic> _$BucketsToJson(Buckets instance) => <String, dynamic>{
  'start': instance.start,
  'sales_count': instance.salesCount,
  'sales_amount': instance.salesAmount,
  'reversed_count': instance.reversedCount,
  'topups_count': instance.topupsCount,
  'topups_amount': instance.topupsAmount,
};

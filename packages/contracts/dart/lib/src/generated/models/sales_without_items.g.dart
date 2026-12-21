// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales_without_items.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SalesWithoutItems _$SalesWithoutItemsFromJson(Map<String, dynamic> json) =>
    SalesWithoutItems(
      count: (json['count'] as num).toInt(),
      amount: (json['amount'] as num).toInt(),
    );

Map<String, dynamic> _$SalesWithoutItemsToJson(SalesWithoutItems instance) =>
    <String, dynamic>{'count': instance.count, 'amount': instance.amount};

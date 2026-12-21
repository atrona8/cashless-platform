// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales_by_source.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SalesBySource _$SalesBySourceFromJson(Map<String, dynamic> json) =>
    SalesBySource(
      source: $enumDecode(_$SourceEnumMap, json['source']),
      count: (json['count'] as num).toInt(),
      amount: (json['amount'] as num).toInt(),
    );

Map<String, dynamic> _$SalesBySourceToJson(SalesBySource instance) =>
    <String, dynamic>{
      'source': instance.source,
      'count': instance.count,
      'amount': instance.amount,
    };

const _$SourceEnumMap = {
  Source.online: 'ONLINE',
  Source.offlineSync: 'OFFLINE_SYNC',
  Source.edgeSync: 'EDGE_SYNC',
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'psp_settlement_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PspSettlementPage _$PspSettlementPageFromJson(Map<String, dynamic> json) =>
    PspSettlementPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => PspSettlement.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$PspSettlementPageToJson(PspSettlementPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

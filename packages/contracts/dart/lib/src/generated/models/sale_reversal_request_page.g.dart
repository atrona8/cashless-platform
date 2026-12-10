// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sale_reversal_request_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaleReversalRequestPage _$SaleReversalRequestPageFromJson(
  Map<String, dynamic> json,
) => SaleReversalRequestPage(
  data: (json['data'] as List<dynamic>)
      .map((e) => SaleReversalRequest.fromJson(e as Map<String, dynamic>))
      .toList(),
  hasMore: json['has_more'] as bool,
  nextCursor: json['next_cursor'] as String?,
);

Map<String, dynamic> _$SaleReversalRequestPageToJson(
  SaleReversalRequestPage instance,
) => <String, dynamic>{
  'data': instance.data,
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
};

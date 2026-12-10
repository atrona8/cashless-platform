// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sale_reversal_request_device_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaleReversalRequestDevicePage _$SaleReversalRequestDevicePageFromJson(
  Map<String, dynamic> json,
) => SaleReversalRequestDevicePage(
  data: (json['data'] as List<dynamic>)
      .map(
        (e) =>
            SaleReversalRequestDeviceView.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  hasMore: json['has_more'] as bool,
  nextCursor: json['next_cursor'] as String?,
);

Map<String, dynamic> _$SaleReversalRequestDevicePageToJson(
  SaleReversalRequestDevicePage instance,
) => <String, dynamic>{
  'data': instance.data,
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
};

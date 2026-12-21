// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchants.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Merchants _$MerchantsFromJson(Map<String, dynamic> json) => Merchants(
  merchantId: json['merchant_id'] as String?,
  name: json['name'] as String?,
  salesCount: (json['sales_count'] as num).toInt(),
  salesAmount: (json['sales_amount'] as num).toInt(),
);

Map<String, dynamic> _$MerchantsToJson(Merchants instance) => <String, dynamic>{
  'merchant_id': instance.merchantId,
  'name': instance.name,
  'sales_count': instance.salesCount,
  'sales_amount': instance.salesAmount,
};

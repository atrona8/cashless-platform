// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'points_of_sale.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PointsOfSale _$PointsOfSaleFromJson(Map<String, dynamic> json) => PointsOfSale(
  posId: json['pos_id'] as String?,
  name: json['name'] as String?,
  merchantName: json['merchant_name'] as String?,
  salesCount: (json['sales_count'] as num).toInt(),
  salesAmount: (json['sales_amount'] as num).toInt(),
);

Map<String, dynamic> _$PointsOfSaleToJson(PointsOfSale instance) =>
    <String, dynamic>{
      'pos_id': instance.posId,
      'name': instance.name,
      'merchant_name': instance.merchantName,
      'sales_count': instance.salesCount,
      'sales_amount': instance.salesAmount,
    };

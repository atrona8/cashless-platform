// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'items3.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Items3 _$Items3FromJson(Map<String, dynamic> json) => Items3(
  labelFr: json['label_fr'] as String,
  labelEn: json['label_en'] as String,
  merchantName: json['merchant_name'] as String?,
  quantity: (json['quantity'] as num).toInt(),
  salesAmount: (json['sales_amount'] as num).toInt(),
);

Map<String, dynamic> _$Items3ToJson(Items3 instance) => <String, dynamic>{
  'label_fr': instance.labelFr,
  'label_en': instance.labelEn,
  'merchant_name': instance.merchantName,
  'quantity': instance.quantity,
  'sales_amount': instance.salesAmount,
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'to_refund.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToRefund _$ToRefundFromJson(Map<String, dynamic> json) => ToRefund(
  total: (json['total'] as List<dynamic>)
      .map((e) => Total.fromJson(e as Map<String, dynamic>))
      .toList(),
  count: (json['count'] as num).toInt(),
  items: (json['items'] as List<dynamic>)
      .map((e) => Items2.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ToRefundToJson(ToRefund instance) => <String, dynamic>{
  'total': instance.total,
  'count': instance.count,
  'items': instance.items,
};

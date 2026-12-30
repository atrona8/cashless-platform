// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'purchases.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Purchases _$PurchasesFromJson(Map<String, dynamic> json) => Purchases(
  otherPaymentId: json['other_payment_id'] as String,
  amount: (json['amount'] as num).toInt(),
  createdAt: DateTime.parse(json['created_at'] as String),
);

Map<String, dynamic> _$PurchasesToJson(Purchases instance) => <String, dynamic>{
  'other_payment_id': instance.otherPaymentId,
  'amount': instance.amount,
  'created_at': instance.createdAt.toIso8601String(),
};

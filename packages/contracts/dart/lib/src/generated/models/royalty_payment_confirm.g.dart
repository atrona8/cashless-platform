// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'royalty_payment_confirm.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoyaltyPaymentConfirm _$RoyaltyPaymentConfirmFromJson(
  Map<String, dynamic> json,
) => RoyaltyPaymentConfirm(
  paidOn: DateTime.parse(json['paid_on'] as String),
  reference: json['reference'] as String,
  payoutId: json['payout_id'] as String?,
);

Map<String, dynamic> _$RoyaltyPaymentConfirmToJson(
  RoyaltyPaymentConfirm instance,
) => <String, dynamic>{
  'paid_on': instance.paidOn.toIso8601String(),
  'reference': instance.reference,
  'payout_id': instance.payoutId,
};

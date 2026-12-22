// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'other_payment_loss_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OtherPaymentLossRequest _$OtherPaymentLossRequestFromJson(
  Map<String, dynamic> json,
) => OtherPaymentLossRequest(
  amount: (json['amount'] as num).toInt(),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$OtherPaymentLossRequestToJson(
  OtherPaymentLossRequest instance,
) => <String, dynamic>{'amount': instance.amount, 'reason': instance.reason};

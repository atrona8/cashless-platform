// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';

part 'other_payment_loss_request.g.dart';

@JsonSerializable()
class OtherPaymentLossRequest {
  const OtherPaymentLossRequest({required this.amount, required this.reason});

  factory OtherPaymentLossRequest.fromJson(Map<String, Object?> json) =>
      _$OtherPaymentLossRequestFromJson(json);

  final Amount amount;
  final String reason;

  Map<String, Object?> toJson() => _$OtherPaymentLossRequestToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'other_method.dart';

part 'other_payment_group_loss_request.g.dart';

@JsonSerializable()
class OtherPaymentGroupLossRequest {
  const OtherPaymentGroupLossRequest({
    required this.cashSessionId,
    required this.otherMethod,
    required this.reason,
  });

  factory OtherPaymentGroupLossRequest.fromJson(Map<String, Object?> json) =>
      _$OtherPaymentGroupLossRequestFromJson(json);

  @JsonKey(name: 'cash_session_id')
  final String cashSessionId;
  @JsonKey(name: 'other_method')
  final OtherMethod otherMethod;
  final String reason;

  Map<String, Object?> toJson() => _$OtherPaymentGroupLossRequestToJson(this);
}

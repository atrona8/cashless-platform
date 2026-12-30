// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'other_payment_loss_cancellation_request.g.dart';

@JsonSerializable()
class OtherPaymentLossCancellationRequest {
  const OtherPaymentLossCancellationRequest({required this.reason});

  factory OtherPaymentLossCancellationRequest.fromJson(
    Map<String, Object?> json,
  ) => _$OtherPaymentLossCancellationRequestFromJson(json);

  final String reason;

  Map<String, Object?> toJson() =>
      _$OtherPaymentLossCancellationRequestToJson(this);
}

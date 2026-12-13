// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'phone_change_request_channel.dart';

part 'phone_change_request.g.dart';

/// Numéro à faire vérifier ou à adopter, et canal d'envoi du code (comme `requestCustomerOtp`).
@JsonSerializable()
class PhoneChangeRequest {
  const PhoneChangeRequest({
    required this.phone,
    this.channel = PhoneChangeRequestChannel.auto,
  });

  factory PhoneChangeRequest.fromJson(Map<String, Object?> json) =>
      _$PhoneChangeRequestFromJson(json);

  final String phone;
  final PhoneChangeRequestChannel channel;

  Map<String, Object?> toJson() => _$PhoneChangeRequestToJson(this);
}

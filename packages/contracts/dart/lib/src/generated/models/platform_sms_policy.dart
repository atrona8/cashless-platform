// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'platform_sms_policy_sms_operator_choice.dart';

part 'platform_sms_policy.g.dart';

@JsonSerializable()
class PlatformSmsPolicy {
  const PlatformSmsPolicy({required this.smsOperatorChoice});

  factory PlatformSmsPolicy.fromJson(Map<String, Object?> json) =>
      _$PlatformSmsPolicyFromJson(json);

  @JsonKey(name: 'sms_operator_choice')
  final PlatformSmsPolicySmsOperatorChoice smsOperatorChoice;

  Map<String, Object?> toJson() => _$PlatformSmsPolicyToJson(this);
}

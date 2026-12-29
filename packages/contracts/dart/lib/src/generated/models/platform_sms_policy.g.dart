// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_sms_policy.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformSmsPolicy _$PlatformSmsPolicyFromJson(Map<String, dynamic> json) =>
    PlatformSmsPolicy(
      smsOperatorChoice: $enumDecode(
        _$PlatformSmsPolicySmsOperatorChoiceEnumMap,
        json['sms_operator_choice'],
      ),
    );

Map<String, dynamic> _$PlatformSmsPolicyToJson(PlatformSmsPolicy instance) =>
    <String, dynamic>{'sms_operator_choice': instance.smsOperatorChoice};

const _$PlatformSmsPolicySmsOperatorChoiceEnumMap = {
  PlatformSmsPolicySmsOperatorChoice.platformOnly: 'PLATFORM_ONLY',
  PlatformSmsPolicySmsOperatorChoice.operatorChoice: 'OPERATOR_CHOICE',
};

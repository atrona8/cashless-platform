// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_sms_test_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorSmsTestResult _$OperatorSmsTestResultFromJson(
  Map<String, dynamic> json,
) => OperatorSmsTestResult(
  ok: json['ok'] as bool,
  failureCode: $enumDecodeNullable(
    _$SmsFailureCodeEnumMap,
    json['failure_code'],
  ),
  testedAt: DateTime.parse(json['tested_at'] as String),
  recipientMasked: json['recipient_masked'] as String,
);

Map<String, dynamic> _$OperatorSmsTestResultToJson(
  OperatorSmsTestResult instance,
) => <String, dynamic>{
  'ok': instance.ok,
  'failure_code': instance.failureCode,
  'tested_at': instance.testedAt.toIso8601String(),
  'recipient_masked': instance.recipientMasked,
};

const _$SmsFailureCodeEnumMap = {
  SmsFailureCode.authFailed: 'AUTH_FAILED',
  SmsFailureCode.connectionFailed: 'CONNECTION_FAILED',
  SmsFailureCode.timeout: 'TIMEOUT',
  SmsFailureCode.senderRefused: 'SENDER_REFUSED',
  SmsFailureCode.recipientRefused: 'RECIPIENT_REFUSED',
};

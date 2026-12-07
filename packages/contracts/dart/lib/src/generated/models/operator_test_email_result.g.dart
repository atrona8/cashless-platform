// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_test_email_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorTestEmailResult _$OperatorTestEmailResultFromJson(
  Map<String, dynamic> json,
) => OperatorTestEmailResult(
  ok: json['ok'] as bool,
  failureCode: $enumDecodeNullable(
    _$OperatorTestEmailResultFailureCodeEnumMap,
    json['failure_code'],
  ),
  testedAt: DateTime.parse(json['tested_at'] as String),
  recipientMasked: json['recipient_masked'] as String,
);

Map<String, dynamic> _$OperatorTestEmailResultToJson(
  OperatorTestEmailResult instance,
) => <String, dynamic>{
  'ok': instance.ok,
  'failure_code': instance.failureCode,
  'tested_at': instance.testedAt.toIso8601String(),
  'recipient_masked': instance.recipientMasked,
};

const _$OperatorTestEmailResultFailureCodeEnumMap = {
  OperatorTestEmailResultFailureCode.authFailed: 'AUTH_FAILED',
  OperatorTestEmailResultFailureCode.connectionFailed: 'CONNECTION_FAILED',
  OperatorTestEmailResultFailureCode.tlsRequired: 'TLS_REQUIRED',
  OperatorTestEmailResultFailureCode.timeout: 'TIMEOUT',
  OperatorTestEmailResultFailureCode.addressRefused: 'ADDRESS_REFUSED',
  OperatorTestEmailResultFailureCode.valueNull: null,
};

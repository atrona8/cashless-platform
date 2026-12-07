// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'last_test.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LastTest _$LastTestFromJson(Map<String, dynamic> json) => LastTest(
  testedAt: DateTime.parse(json['tested_at'] as String),
  ok: json['ok'] as bool,
  failureCode: $enumDecodeNullable(_$FailureCodeEnumMap, json['failure_code']),
);

Map<String, dynamic> _$LastTestToJson(LastTest instance) => <String, dynamic>{
  'tested_at': instance.testedAt.toIso8601String(),
  'ok': instance.ok,
  'failure_code': instance.failureCode,
};

const _$FailureCodeEnumMap = {
  FailureCode.authFailed: 'AUTH_FAILED',
  FailureCode.connectionFailed: 'CONNECTION_FAILED',
  FailureCode.tlsRequired: 'TLS_REQUIRED',
  FailureCode.timeout: 'TIMEOUT',
  FailureCode.addressRefused: 'ADDRESS_REFUSED',
  FailureCode.valueNull: null,
};

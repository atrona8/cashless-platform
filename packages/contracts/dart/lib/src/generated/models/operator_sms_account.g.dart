// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_sms_account.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorSmsAccount _$OperatorSmsAccountFromJson(Map<String, dynamic> json) =>
    OperatorSmsAccount(
      configured: json['configured'] as bool,
      provider: $enumDecodeNullable(_$SmsProviderEnumMap, json['provider']),
      senderId: json['sender_id'] as String?,
      secretSet: json['secret_set'] as bool,
      secretSetAt: json['secret_set_at'] == null
          ? null
          : DateTime.parse(json['secret_set_at'] as String),
      active: json['active'] as bool,
      lastTestAt: json['last_test_at'] == null
          ? null
          : DateTime.parse(json['last_test_at'] as String),
      lastTestOk: json['last_test_ok'] as bool?,
      lastTestFailureCode: $enumDecodeNullable(
        _$SmsFailureCodeEnumMap,
        json['last_test_failure_code'],
      ),
      updatedAt: json['updated_at'] == null
          ? null
          : DateTime.parse(json['updated_at'] as String),
      smsMode: $enumDecodeNullable(
        _$OperatorSmsAccountSmsModeEnumMap,
        json['sms_mode'],
      ),
    );

Map<String, dynamic> _$OperatorSmsAccountToJson(OperatorSmsAccount instance) =>
    <String, dynamic>{
      'configured': instance.configured,
      'sms_mode': instance.smsMode,
      'provider': instance.provider,
      'sender_id': instance.senderId,
      'secret_set': instance.secretSet,
      'secret_set_at': instance.secretSetAt?.toIso8601String(),
      'active': instance.active,
      'last_test_at': instance.lastTestAt?.toIso8601String(),
      'last_test_ok': instance.lastTestOk,
      'last_test_failure_code': instance.lastTestFailureCode,
      'updated_at': instance.updatedAt?.toIso8601String(),
    };

const _$SmsProviderEnumMap = {
  SmsProvider.fakeA: 'FAKE_A',
  SmsProvider.fakeB: 'FAKE_B',
};

const _$SmsFailureCodeEnumMap = {
  SmsFailureCode.authFailed: 'AUTH_FAILED',
  SmsFailureCode.connectionFailed: 'CONNECTION_FAILED',
  SmsFailureCode.timeout: 'TIMEOUT',
  SmsFailureCode.senderRefused: 'SENDER_REFUSED',
  SmsFailureCode.recipientRefused: 'RECIPIENT_REFUSED',
};

const _$OperatorSmsAccountSmsModeEnumMap = {
  OperatorSmsAccountSmsMode.platform: 'PLATFORM',
  OperatorSmsAccountSmsMode.own: 'OWN',
};

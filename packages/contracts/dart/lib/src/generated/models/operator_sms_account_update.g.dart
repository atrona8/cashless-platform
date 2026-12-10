// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_sms_account_update.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorSmsAccountUpdate _$OperatorSmsAccountUpdateFromJson(
  Map<String, dynamic> json,
) => OperatorSmsAccountUpdate(
  provider: $enumDecode(_$SmsProviderEnumMap, json['provider']),
  senderId: json['sender_id'] as String,
  secret: json['secret'] as String?,
);

Map<String, dynamic> _$OperatorSmsAccountUpdateToJson(
  OperatorSmsAccountUpdate instance,
) => <String, dynamic>{
  'provider': instance.provider,
  'sender_id': instance.senderId,
  'secret': instance.secret,
};

const _$SmsProviderEnumMap = {
  SmsProvider.fakeA: 'FAKE_A',
  SmsProvider.fakeB: 'FAKE_B',
};

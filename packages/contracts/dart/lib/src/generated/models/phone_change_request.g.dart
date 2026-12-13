// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_change_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneChangeRequest _$PhoneChangeRequestFromJson(Map<String, dynamic> json) =>
    PhoneChangeRequest(
      phone: json['phone'] as String,
      channel:
          $enumDecodeNullable(
            _$PhoneChangeRequestChannelEnumMap,
            json['channel'],
          ) ??
          PhoneChangeRequestChannel.auto,
    );

Map<String, dynamic> _$PhoneChangeRequestToJson(PhoneChangeRequest instance) =>
    <String, dynamic>{'phone': instance.phone, 'channel': instance.channel};

const _$PhoneChangeRequestChannelEnumMap = {
  PhoneChangeRequestChannel.auto: 'AUTO',
  PhoneChangeRequestChannel.sms: 'SMS',
  PhoneChangeRequestChannel.whatsapp: 'WHATSAPP',
};

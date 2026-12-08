// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stand_call_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StandCallCreate _$StandCallCreateFromJson(Map<String, dynamic> json) =>
    StandCallCreate(
      reason: $enumDecode(_$StandCallReasonEnumMap, json['reason']),
      note: json['note'] as String?,
    );

Map<String, dynamic> _$StandCallCreateToJson(StandCallCreate instance) =>
    <String, dynamic>{'reason': instance.reason, 'note': instance.note};

const _$StandCallReasonEnumMap = {
  StandCallReason.cancellation: 'CANCELLATION',
  StandCallReason.wristbandRefused: 'WRISTBAND_REFUSED',
  StandCallReason.terminal: 'TERMINAL',
  StandCallReason.cash: 'CASH',
  StandCallReason.other: 'OTHER',
};

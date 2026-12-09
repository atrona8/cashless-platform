// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stand_call_device_view.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StandCallDeviceView _$StandCallDeviceViewFromJson(Map<String, dynamic> json) =>
    StandCallDeviceView(
      callId: json['call_id'] as String,
      status: $enumDecode(_$StandCallStatusEnumMap, json['status']),
      reason: $enumDecode(_$StandCallReasonEnumMap, json['reason']),
      createdAt: DateTime.parse(json['created_at'] as String),
      takenAt: json['taken_at'] == null
          ? null
          : DateTime.parse(json['taken_at'] as String),
      takenByName: json['taken_by_name'] as String?,
      closedAt: json['closed_at'] == null
          ? null
          : DateTime.parse(json['closed_at'] as String),
      outcome: $enumDecodeNullable(_$StandCallOutcomeEnumMap, json['outcome']),
    );

Map<String, dynamic> _$StandCallDeviceViewToJson(
  StandCallDeviceView instance,
) => <String, dynamic>{
  'call_id': instance.callId,
  'status': instance.status,
  'reason': instance.reason,
  'created_at': instance.createdAt.toIso8601String(),
  'taken_at': instance.takenAt?.toIso8601String(),
  'taken_by_name': instance.takenByName,
  'closed_at': instance.closedAt?.toIso8601String(),
  'outcome': instance.outcome,
};

const _$StandCallStatusEnumMap = {
  StandCallStatus.open: 'OPEN',
  StandCallStatus.taken: 'TAKEN',
  StandCallStatus.closed: 'CLOSED',
};

const _$StandCallReasonEnumMap = {
  StandCallReason.cancellation: 'CANCELLATION',
  StandCallReason.wristbandRefused: 'WRISTBAND_REFUSED',
  StandCallReason.terminal: 'TERMINAL',
  StandCallReason.cash: 'CASH',
  StandCallReason.other: 'OTHER',
};

const _$StandCallOutcomeEnumMap = {
  StandCallOutcome.resolved: 'RESOLVED',
  StandCallOutcome.cancellationRequested: 'CANCELLATION_REQUESTED',
  StandCallOutcome.referredToOperator: 'REFERRED_TO_OPERATOR',
  StandCallOutcome.noAction: 'NO_ACTION',
  StandCallOutcome.cancelledByStand: 'CANCELLED_BY_STAND',
};

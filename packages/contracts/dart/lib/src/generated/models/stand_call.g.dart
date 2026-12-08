// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stand_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StandCall _$StandCallFromJson(Map<String, dynamic> json) => StandCall(
  callId: json['call_id'] as String,
  eventId: json['event_id'] as String,
  deviceId: json['device_id'] as String,
  deviceSerial: json['device_serial'] as String,
  posId: json['pos_id'] as String,
  posName: json['pos_name'] as String,
  reason: $enumDecode(_$StandCallReasonEnumMap, json['reason']),
  note: json['note'] as String?,
  status: $enumDecode(_$StandCallStatusEnumMap, json['status']),
  createdAt: DateTime.parse(json['created_at'] as String),
  takenBy: json['taken_by'] as String?,
  takenByName: json['taken_by_name'] as String?,
  takenAt: json['taken_at'] == null
      ? null
      : DateTime.parse(json['taken_at'] as String),
  closedBy: json['closed_by'] as String?,
  closedAt: json['closed_at'] == null
      ? null
      : DateTime.parse(json['closed_at'] as String),
  outcome: $enumDecodeNullable(_$StandCallOutcomeEnumMap, json['outcome']),
);

Map<String, dynamic> _$StandCallToJson(StandCall instance) => <String, dynamic>{
  'call_id': instance.callId,
  'event_id': instance.eventId,
  'device_id': instance.deviceId,
  'device_serial': instance.deviceSerial,
  'pos_id': instance.posId,
  'pos_name': instance.posName,
  'reason': instance.reason,
  'note': instance.note,
  'status': instance.status,
  'created_at': instance.createdAt.toIso8601String(),
  'taken_by': instance.takenBy,
  'taken_by_name': instance.takenByName,
  'taken_at': instance.takenAt?.toIso8601String(),
  'closed_by': instance.closedBy,
  'closed_at': instance.closedAt?.toIso8601String(),
  'outcome': instance.outcome,
};

const _$StandCallReasonEnumMap = {
  StandCallReason.cancellation: 'CANCELLATION',
  StandCallReason.wristbandRefused: 'WRISTBAND_REFUSED',
  StandCallReason.terminal: 'TERMINAL',
  StandCallReason.cash: 'CASH',
  StandCallReason.other: 'OTHER',
};

const _$StandCallStatusEnumMap = {
  StandCallStatus.open: 'OPEN',
  StandCallStatus.taken: 'TAKEN',
  StandCallStatus.closed: 'CLOSED',
};

const _$StandCallOutcomeEnumMap = {
  StandCallOutcome.resolved: 'RESOLVED',
  StandCallOutcome.cancellationRequested: 'CANCELLATION_REQUESTED',
  StandCallOutcome.referredToOperator: 'REFERRED_TO_OPERATOR',
  StandCallOutcome.noAction: 'NO_ACTION',
  StandCallOutcome.cancelledByStand: 'CANCELLED_BY_STAND',
};

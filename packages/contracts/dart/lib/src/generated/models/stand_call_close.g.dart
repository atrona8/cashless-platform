// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stand_call_close.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StandCallClose _$StandCallCloseFromJson(Map<String, dynamic> json) =>
    StandCallClose(
      outcome: $enumDecode(_$StandCallCloseOutcomeEnumMap, json['outcome']),
    );

Map<String, dynamic> _$StandCallCloseToJson(StandCallClose instance) =>
    <String, dynamic>{'outcome': instance.outcome};

const _$StandCallCloseOutcomeEnumMap = {
  StandCallCloseOutcome.resolved: 'RESOLVED',
  StandCallCloseOutcome.cancellationRequested: 'CANCELLATION_REQUESTED',
  StandCallCloseOutcome.referredToOperator: 'REFERRED_TO_OPERATOR',
  StandCallCloseOutcome.noAction: 'NO_ACTION',
};

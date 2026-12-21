// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'failure_reasons.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FailureReasons _$FailureReasonsFromJson(Map<String, dynamic> json) =>
    FailureReasons(
      reason: json['reason'] as String,
      count: (json['count'] as num).toInt(),
    );

Map<String, dynamic> _$FailureReasonsToJson(FailureReasons instance) =>
    <String, dynamic>{'reason': instance.reason, 'count': instance.count};

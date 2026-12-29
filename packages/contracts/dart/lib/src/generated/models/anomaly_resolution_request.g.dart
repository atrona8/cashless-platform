// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'anomaly_resolution_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AnomalyResolutionRequest _$AnomalyResolutionRequestFromJson(
  Map<String, dynamic> json,
) => AnomalyResolutionRequest(
  reason: json['reason'] as String,
  softwareFault: json['software_fault'] as bool?,
);

Map<String, dynamic> _$AnomalyResolutionRequestToJson(
  AnomalyResolutionRequest instance,
) => <String, dynamic>{
  'reason': instance.reason,
  'software_fault': instance.softwareFault,
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payout_result_rejection.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayoutResultRejection _$PayoutResultRejectionFromJson(
  Map<String, dynamic> json,
) => PayoutResultRejection(
  resultEntryNo: (json['result_entry_no'] as num).toInt(),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$PayoutResultRejectionToJson(
  PayoutResultRejection instance,
) => <String, dynamic>{
  'result_entry_no': instance.resultEntryNo,
  'reason': instance.reason,
};

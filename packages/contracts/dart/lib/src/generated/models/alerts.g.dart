// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'alerts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Alerts _$AlertsFromJson(Map<String, dynamic> json) => Alerts(
  kind: $enumDecode(_$KindEnumMap, json['kind']),
  count: (json['count'] as num).toInt(),
  eventId: json['event_id'] as String?,
);

Map<String, dynamic> _$AlertsToJson(Alerts instance) => <String, dynamic>{
  'kind': instance.kind,
  'count': instance.count,
  'event_id': instance.eventId,
};

const _$KindEnumMap = {
  Kind.appTopupToRefund: 'APP_TOPUP_TO_REFUND',
  Kind.eventEndedStillLive: 'EVENT_ENDED_STILL_LIVE',
  Kind.closingLate: 'CLOSING_LATE',
  Kind.payoutBlocked: 'PAYOUT_BLOCKED',
  Kind.enrollmentFailures: 'ENROLLMENT_FAILURES',
};

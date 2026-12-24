// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum Kind {
  @JsonValue('APP_TOPUP_TO_REFUND')
  appTopupToRefund('APP_TOPUP_TO_REFUND'),
  @JsonValue('EVENT_ENDED_STILL_LIVE')
  eventEndedStillLive('EVENT_ENDED_STILL_LIVE'),
  @JsonValue('CLOSING_LATE')
  closingLate('CLOSING_LATE'),
  @JsonValue('PAYOUT_BLOCKED')
  payoutBlocked('PAYOUT_BLOCKED'),
  @JsonValue('ENROLLMENT_FAILURES')
  enrollmentFailures('ENROLLMENT_FAILURES');

  const Kind(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}

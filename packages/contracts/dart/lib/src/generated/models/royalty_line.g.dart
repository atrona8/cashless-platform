// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'royalty_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoyaltyLine _$RoyaltyLineFromJson(Map<String, dynamic> json) => RoyaltyLine(
  lineId: json['line_id'] as String,
  operatorId: json['operator_id'] as String,
  operatorName: json['operator_name'] as String,
  eventId: json['event_id'] as String,
  eventName: json['event_name'] as String,
  currency: json['currency'] as String,
  amountTtc: (json['amount_ttc'] as num).toInt(),
  amountHt: (json['amount_ht'] as num).toInt(),
  amountTax: (json['amount_tax'] as num).toInt(),
  status: $enumDecode(_$RoyaltyLineStatusEnumMap, json['status']),
  contestExpired: json['contest_expired'] as bool,
  blockReason: json['block_reason'] as String?,
  contestReason: json['contest_reason'] as String?,
  contestedAt: json['contested_at'] == null
      ? null
      : DateTime.parse(json['contested_at'] as String),
  contestDeadline: json['contest_deadline'] == null
      ? null
      : DateTime.parse(json['contest_deadline'] as String),
  validationNote: json['validation_note'] as String?,
  paidOn: json['paid_on'] == null
      ? null
      : DateTime.parse(json['paid_on'] as String),
  paymentReference: json['payment_reference'] as String?,
  createdAt: DateTime.parse(json['created_at'] as String),
  updatedAt: DateTime.parse(json['updated_at'] as String),
);

Map<String, dynamic> _$RoyaltyLineToJson(RoyaltyLine instance) =>
    <String, dynamic>{
      'line_id': instance.lineId,
      'operator_id': instance.operatorId,
      'operator_name': instance.operatorName,
      'event_id': instance.eventId,
      'event_name': instance.eventName,
      'currency': instance.currency,
      'amount_ttc': instance.amountTtc,
      'amount_ht': instance.amountHt,
      'amount_tax': instance.amountTax,
      'status': instance.status,
      'contest_expired': instance.contestExpired,
      'block_reason': instance.blockReason,
      'contest_reason': instance.contestReason,
      'contested_at': instance.contestedAt?.toIso8601String(),
      'contest_deadline': instance.contestDeadline?.toIso8601String(),
      'validation_note': instance.validationNote,
      'paid_on': instance.paidOn?.toIso8601String(),
      'payment_reference': instance.paymentReference,
      'created_at': instance.createdAt.toIso8601String(),
      'updated_at': instance.updatedAt.toIso8601String(),
    };

const _$RoyaltyLineStatusEnumMap = {
  RoyaltyLineStatus.toValidate: 'TO_VALIDATE',
  RoyaltyLineStatus.toPay: 'TO_PAY',
  RoyaltyLineStatus.paid: 'PAID',
  RoyaltyLineStatus.blocked: 'BLOCKED',
  RoyaltyLineStatus.contested: 'CONTESTED',
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ledgers_ledger_id_psp_settlements_approval_requests_request_body.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LedgersLedgerIdPspSettlementsApprovalRequestsRequestBody
_$LedgersLedgerIdPspSettlementsApprovalRequestsRequestBodyFromJson(
  Map<String, dynamic> json,
) => LedgersLedgerIdPspSettlementsApprovalRequestsRequestBody(
  channel: json['channel'] as String,
  amount: (json['amount'] as num).toInt(),
  bankReference: json['bank_reference'] as String,
);

Map<String, dynamic>
_$LedgersLedgerIdPspSettlementsApprovalRequestsRequestBodyToJson(
  LedgersLedgerIdPspSettlementsApprovalRequestsRequestBody instance,
) => <String, dynamic>{
  'channel': instance.channel,
  'amount': instance.amount,
  'bank_reference': instance.bankReference,
};

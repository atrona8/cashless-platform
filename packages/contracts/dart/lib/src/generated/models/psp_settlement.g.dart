// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'psp_settlement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PspSettlement _$PspSettlementFromJson(Map<String, dynamic> json) =>
    PspSettlement(
      approvalRequestId: json['approval_request_id'] as String,
      status: $enumDecode(_$ApprovalRequestStatusEnumMap, json['status']),
      channel: json['channel'] as String,
      amount: (json['amount'] as num).toInt(),
      currency: json['currency'] as String,
      bankReference: json['bank_reference'] as String,
      requestedBy: json['requested_by'] as String,
      requestedAt: DateTime.parse(json['requested_at'] as String),
      decidedBy: json['decided_by'] as String?,
      decidedAt: json['decided_at'] == null
          ? null
          : DateTime.parse(json['decided_at'] as String),
      transactionId: json['transaction_id'] as String?,
    );

Map<String, dynamic> _$PspSettlementToJson(PspSettlement instance) =>
    <String, dynamic>{
      'approval_request_id': instance.approvalRequestId,
      'status': instance.status,
      'channel': instance.channel,
      'amount': instance.amount,
      'currency': instance.currency,
      'bank_reference': instance.bankReference,
      'requested_by': instance.requestedBy,
      'requested_at': instance.requestedAt.toIso8601String(),
      'decided_by': instance.decidedBy,
      'decided_at': instance.decidedAt?.toIso8601String(),
      'transaction_id': instance.transactionId,
    };

const _$ApprovalRequestStatusEnumMap = {
  ApprovalRequestStatus.pending: 'PENDING',
  ApprovalRequestStatus.approved: 'APPROVED',
  ApprovalRequestStatus.rejected: 'REJECTED',
  ApprovalRequestStatus.expired: 'EXPIRED',
  ApprovalRequestStatus.executed: 'EXECUTED',
  ApprovalRequestStatus.failed: 'FAILED',
};

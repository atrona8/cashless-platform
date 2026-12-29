// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'anomaly_resolution.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AnomalyResolution _$AnomalyResolutionFromJson(Map<String, dynamic> json) =>
    AnomalyResolution(
      approvalRequestId: json['approval_request_id'] as String,
      amount: (json['amount'] as num).toInt(),
      debits: (json['debits'] as List<dynamic>)
          .map(
            (e) => AnomalyResolutionDebit.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
      requestedBy: json['requested_by'] as String,
      approvedBy: json['approved_by'] as String?,
      transactionId: json['transaction_id'] as String?,
    );

Map<String, dynamic> _$AnomalyResolutionToJson(AnomalyResolution instance) =>
    <String, dynamic>{
      'approval_request_id': instance.approvalRequestId,
      'amount': instance.amount,
      'debits': instance.debits,
      'requested_by': instance.requestedBy,
      'approved_by': instance.approvedBy,
      'transaction_id': instance.transactionId,
    };

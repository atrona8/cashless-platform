// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sale_reversal_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaleReversalRequest _$SaleReversalRequestFromJson(Map<String, dynamic> json) =>
    SaleReversalRequest(
      requestId: json['request_id'] as String,
      transactionId: json['transaction_id'] as String,
      status: $enumDecode(_$SaleReversalRequestStatusEnumMap, json['status']),
      reason: $enumDecode(_$SaleReversalRequestReasonEnumMap, json['reason']),
      note: json['note'] as String?,
      refusalReason: json['refusal_reason'] as String?,
      decidedByName: json['decided_by_name'] as String?,
      createdAt: DateTime.parse(json['created_at'] as String),
      decidedAt: json['decided_at'] == null
          ? null
          : DateTime.parse(json['decided_at'] as String),
      deviceId: json['device_id'] as String,
      posId: json['pos_id'] as String,
      vendorDisplayName: json['vendor_display_name'] as String,
      amount: (json['amount'] as num).toInt(),
      currency: json['currency'] as String,
      saleRecordedAt: DateTime.parse(json['sale_recorded_at'] as String),
      reversalTxId: json['reversal_tx_id'] as String?,
    );

Map<String, dynamic> _$SaleReversalRequestToJson(
  SaleReversalRequest instance,
) => <String, dynamic>{
  'request_id': instance.requestId,
  'transaction_id': instance.transactionId,
  'status': instance.status,
  'reason': instance.reason,
  'note': instance.note,
  'refusal_reason': instance.refusalReason,
  'decided_by_name': instance.decidedByName,
  'created_at': instance.createdAt.toIso8601String(),
  'decided_at': instance.decidedAt?.toIso8601String(),
  'device_id': instance.deviceId,
  'pos_id': instance.posId,
  'vendor_display_name': instance.vendorDisplayName,
  'amount': instance.amount,
  'currency': instance.currency,
  'sale_recorded_at': instance.saleRecordedAt.toIso8601String(),
  'reversal_tx_id': instance.reversalTxId,
};

const _$SaleReversalRequestStatusEnumMap = {
  SaleReversalRequestStatus.pending: 'PENDING',
  SaleReversalRequestStatus.validated: 'VALIDATED',
  SaleReversalRequestStatus.refused: 'REFUSED',
};

const _$SaleReversalRequestReasonEnumMap = {
  SaleReversalRequestReason.inputError: 'INPUT_ERROR',
  SaleReversalRequestReason.customerCancelled: 'CUSTOMER_CANCELLED',
  SaleReversalRequestReason.productUnavailable: 'PRODUCT_UNAVAILABLE',
  SaleReversalRequestReason.duplicate: 'DUPLICATE',
  SaleReversalRequestReason.other: 'OTHER',
};

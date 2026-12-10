// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sale_reversal_request_device_view.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaleReversalRequestDeviceView _$SaleReversalRequestDeviceViewFromJson(
  Map<String, dynamic> json,
) => SaleReversalRequestDeviceView(
  requestId: json['request_id'] as String,
  transactionId: json['transaction_id'] as String,
  status: $enumDecode(_$SaleReversalRequestStatusEnumMap, json['status']),
  reason: $enumDecode(
    _$SaleReversalRequestDeviceViewReasonEnumMap,
    json['reason'],
  ),
  note: json['note'] as String?,
  refusalReason: json['refusal_reason'] as String?,
  decidedByName: json['decided_by_name'] as String?,
  createdAt: DateTime.parse(json['created_at'] as String),
  decidedAt: json['decided_at'] == null
      ? null
      : DateTime.parse(json['decided_at'] as String),
);

Map<String, dynamic> _$SaleReversalRequestDeviceViewToJson(
  SaleReversalRequestDeviceView instance,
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
};

const _$SaleReversalRequestStatusEnumMap = {
  SaleReversalRequestStatus.pending: 'PENDING',
  SaleReversalRequestStatus.validated: 'VALIDATED',
  SaleReversalRequestStatus.refused: 'REFUSED',
};

const _$SaleReversalRequestDeviceViewReasonEnumMap = {
  SaleReversalRequestDeviceViewReason.inputError: 'INPUT_ERROR',
  SaleReversalRequestDeviceViewReason.customerCancelled: 'CUSTOMER_CANCELLED',
  SaleReversalRequestDeviceViewReason.productUnavailable: 'PRODUCT_UNAVAILABLE',
  SaleReversalRequestDeviceViewReason.duplicate: 'DUPLICATE',
  SaleReversalRequestDeviceViewReason.other: 'OTHER',
};

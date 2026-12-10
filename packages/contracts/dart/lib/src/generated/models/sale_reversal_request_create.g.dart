// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sale_reversal_request_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaleReversalRequestCreate _$SaleReversalRequestCreateFromJson(
  Map<String, dynamic> json,
) => SaleReversalRequestCreate(
  transactionId: json['transaction_id'] as String,
  reason: $enumDecode(_$SaleReversalRequestCreateReasonEnumMap, json['reason']),
  note: json['note'] as String?,
  vendorSessionId: json['vendor_session_id'] as String?,
);

Map<String, dynamic> _$SaleReversalRequestCreateToJson(
  SaleReversalRequestCreate instance,
) => <String, dynamic>{
  'transaction_id': instance.transactionId,
  'reason': instance.reason,
  'note': instance.note,
  'vendor_session_id': instance.vendorSessionId,
};

const _$SaleReversalRequestCreateReasonEnumMap = {
  SaleReversalRequestCreateReason.inputError: 'INPUT_ERROR',
  SaleReversalRequestCreateReason.customerCancelled: 'CUSTOMER_CANCELLED',
  SaleReversalRequestCreateReason.productUnavailable: 'PRODUCT_UNAVAILABLE',
  SaleReversalRequestCreateReason.duplicate: 'DUPLICATE',
  SaleReversalRequestCreateReason.other: 'OTHER',
};

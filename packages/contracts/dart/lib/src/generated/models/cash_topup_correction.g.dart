// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cash_topup_correction.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CashTopupCorrection _$CashTopupCorrectionFromJson(Map<String, dynamic> json) =>
    CashTopupCorrection(
      correctionId: json['correction_id'] as String,
      createdAt: DateTime.parse(json['created_at'] as String),
      wrongTransactionId: json['wrong_transaction_id'] as String,
      reversalTransactionId: json['reversal_transaction_id'] as String,
      correctedTransactionId: json['corrected_transaction_id'] as String?,
      oldAmount: (json['old_amount'] as num).toInt(),
      newAmount: (json['new_amount'] as num?)?.toInt(),
      currency: json['currency'] as String,
      reason: $enumDecode(_$CashTopupCorrectionReasonEnumMap, json['reason']),
      cashierId: json['cashier_id'] as String,
      supervisorId: json['supervisor_id'] as String,
      cashSessionId: json['cash_session_id'] as String,
      cashierName: json['cashier_name'] as String?,
      supervisorName: json['supervisor_name'] as String?,
    );

Map<String, dynamic> _$CashTopupCorrectionToJson(
  CashTopupCorrection instance,
) => <String, dynamic>{
  'correction_id': instance.correctionId,
  'created_at': instance.createdAt.toIso8601String(),
  'wrong_transaction_id': instance.wrongTransactionId,
  'reversal_transaction_id': instance.reversalTransactionId,
  'corrected_transaction_id': instance.correctedTransactionId,
  'old_amount': instance.oldAmount,
  'new_amount': instance.newAmount,
  'currency': instance.currency,
  'reason': instance.reason,
  'cashier_id': instance.cashierId,
  'cashier_name': instance.cashierName,
  'supervisor_id': instance.supervisorId,
  'supervisor_name': instance.supervisorName,
  'cash_session_id': instance.cashSessionId,
};

const _$CashTopupCorrectionReasonEnumMap = {
  CashTopupCorrectionReason.amountError: 'AMOUNT_ERROR',
  CashTopupCorrectionReason.wrongMedia: 'WRONG_MEDIA',
  CashTopupCorrectionReason.cashNotReceived: 'CASH_NOT_RECEIVED',
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_topup_correction_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskTopupCorrectionResult _$DeskTopupCorrectionResultFromJson(
  Map<String, dynamic> json,
) => DeskTopupCorrectionResult(
  correctionId: json['correction_id'] as String,
  reversalTransactionId: json['reversal_transaction_id'] as String,
  correctedTransactionId: json['corrected_transaction_id'] as String?,
  oldAmount: (json['old_amount'] as num).toInt(),
  newAmount: (json['new_amount'] as num?)?.toInt(),
  currency: json['currency'] as String,
  balanceAfter: Balance.fromJson(json['balance_after'] as Map<String, dynamic>),
);

Map<String, dynamic> _$DeskTopupCorrectionResultToJson(
  DeskTopupCorrectionResult instance,
) => <String, dynamic>{
  'correction_id': instance.correctionId,
  'reversal_transaction_id': instance.reversalTransactionId,
  'corrected_transaction_id': instance.correctedTransactionId,
  'old_amount': instance.oldAmount,
  'new_amount': instance.newAmount,
  'currency': instance.currency,
  'balance_after': instance.balanceAfter,
};

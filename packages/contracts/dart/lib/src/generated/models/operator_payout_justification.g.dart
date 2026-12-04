// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_payout_justification.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorPayoutJustification _$OperatorPayoutJustificationFromJson(
  Map<String, dynamic> json,
) => OperatorPayoutJustification(
  ledgerId: json['ledger_id'] as String,
  payoutId: json['payout_id'] as String,
  lines: (json['lines'] as List<dynamic>)
      .map(
        (e) =>
            OperatorPayoutJustificationLine.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  total: (json['total'] as num).toInt(),
);

Map<String, dynamic> _$OperatorPayoutJustificationToJson(
  OperatorPayoutJustification instance,
) => <String, dynamic>{
  'ledger_id': instance.ledgerId,
  'payout_id': instance.payoutId,
  'lines': instance.lines,
  'total': instance.total,
};

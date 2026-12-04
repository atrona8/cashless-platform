// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_payout_justification_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorPayoutJustificationLine _$OperatorPayoutJustificationLineFromJson(
  Map<String, dynamic> json,
) => OperatorPayoutJustificationLine(
  partyId: json['party_id'] as String,
  partyKind: $enumDecode(
    _$OperatorPayoutJustificationLinePartyKindEnumMap,
    json['party_kind'],
  ),
  accountCode: json['account_code'] as String,
  amount: (json['amount'] as num).toInt(),
);

Map<String, dynamic> _$OperatorPayoutJustificationLineToJson(
  OperatorPayoutJustificationLine instance,
) => <String, dynamic>{
  'party_id': instance.partyId,
  'party_kind': instance.partyKind,
  'account_code': instance.accountCode,
  'amount': instance.amount,
};

const _$OperatorPayoutJustificationLinePartyKindEnumMap = {
  OperatorPayoutJustificationLinePartyKind.platform: 'PLATFORM',
  OperatorPayoutJustificationLinePartyKind.valueOperator: 'OPERATOR',
  OperatorPayoutJustificationLinePartyKind.organizer: 'ORGANIZER',
  OperatorPayoutJustificationLinePartyKind.merchant: 'MERCHANT',
  OperatorPayoutJustificationLinePartyKind.customer: 'CUSTOMER',
  OperatorPayoutJustificationLinePartyKind.thirdParty: 'THIRD_PARTY',
};

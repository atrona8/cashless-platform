// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'get_ledgers_ledger_id_other_payments_gaps_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GetLedgersLedgerIdOtherPaymentsGapsResponse
_$GetLedgersLedgerIdOtherPaymentsGapsResponseFromJson(
  Map<String, dynamic> json,
) => GetLedgersLedgerIdOtherPaymentsGapsResponse(
  nextCursor: json['next_cursor'] as String?,
  hasMore: json['has_more'] as bool,
  data: (json['data'] as List<dynamic>)
      .map((e) => OtherPaymentGap.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$GetLedgersLedgerIdOtherPaymentsGapsResponseToJson(
  GetLedgersLedgerIdOtherPaymentsGapsResponse instance,
) => <String, dynamic>{
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
  'data': instance.data,
};

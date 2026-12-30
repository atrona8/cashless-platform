// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'other_payment_loss.dart';
import 'page_meta.dart';

part 'get_ledgers_ledger_id_other_payment_losses_response.g.dart';

@JsonSerializable()
class GetLedgersLedgerIdOtherPaymentLossesResponse {
  const GetLedgersLedgerIdOtherPaymentLossesResponse({
    required this.nextCursor,
    required this.hasMore,
    required this.data,
  });

  factory GetLedgersLedgerIdOtherPaymentLossesResponse.fromJson(
    Map<String, Object?> json,
  ) => _$GetLedgersLedgerIdOtherPaymentLossesResponseFromJson(json);

  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;
  final List<OtherPaymentLoss> data;

  Map<String, Object?> toJson() =>
      _$GetLedgersLedgerIdOtherPaymentLossesResponseToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';

part 'ledgers_ledger_id_psp_settlements_approval_requests_request_body.g.dart';

@JsonSerializable()
class LedgersLedgerIdPspSettlementsApprovalRequestsRequestBody {
  const LedgersLedgerIdPspSettlementsApprovalRequestsRequestBody({
    required this.channel,
    required this.amount,
    required this.bankReference,
  });

  factory LedgersLedgerIdPspSettlementsApprovalRequestsRequestBody.fromJson(
    Map<String, Object?> json,
  ) => _$LedgersLedgerIdPspSettlementsApprovalRequestsRequestBodyFromJson(json);

  /// Canal du PSP, celui de son compte `A-PSP-<channel>` dans le grand livre.
  final String channel;
  final Amount amount;

  /// Référence du virement sur le relevé bancaire.
  @JsonKey(name: 'bank_reference')
  final String bankReference;

  Map<String, Object?> toJson() =>
      _$LedgersLedgerIdPspSettlementsApprovalRequestsRequestBodyToJson(this);
}

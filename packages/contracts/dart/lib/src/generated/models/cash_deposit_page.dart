// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'cash_deposit.dart';

part 'cash_deposit_page.g.dart';

@JsonSerializable()
class CashDepositPage {
  const CashDepositPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory CashDepositPage.fromJson(Map<String, Object?> json) =>
      _$CashDepositPageFromJson(json);

  final List<CashDeposit> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$CashDepositPageToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'platform_cash_account.g.dart';

@JsonSerializable()
class PlatformCashAccount {
  const PlatformCashAccount({required this.accountCode, required this.balance});

  factory PlatformCashAccount.fromJson(Map<String, Object?> json) =>
      _$PlatformCashAccountFromJson(json);

  @JsonKey(name: 'account_code')
  final String accountCode;
  final int balance;

  Map<String, Object?> toJson() => _$PlatformCashAccountToJson(this);
}

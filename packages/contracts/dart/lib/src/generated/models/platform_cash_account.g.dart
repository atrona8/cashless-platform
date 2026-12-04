// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_cash_account.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformCashAccount _$PlatformCashAccountFromJson(Map<String, dynamic> json) =>
    PlatformCashAccount(
      accountCode: json['account_code'] as String,
      balance: (json['balance'] as num).toInt(),
    );

Map<String, dynamic> _$PlatformCashAccountToJson(
  PlatformCashAccount instance,
) => <String, dynamic>{
  'account_code': instance.accountCode,
  'balance': instance.balance,
};

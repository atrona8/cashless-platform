// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cash_deposit_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CashDepositPage _$CashDepositPageFromJson(Map<String, dynamic> json) =>
    CashDepositPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => CashDeposit.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$CashDepositPageToJson(CashDepositPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };

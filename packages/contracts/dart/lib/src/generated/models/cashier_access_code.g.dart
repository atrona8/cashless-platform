// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cashier_access_code.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CashierAccessCode _$CashierAccessCodeFromJson(Map<String, dynamic> json) =>
    CashierAccessCode(
      userId: json['user_id'] as String,
      code: json['code'] as String,
      expiresAt: DateTime.parse(json['expires_at'] as String),
    );

Map<String, dynamic> _$CashierAccessCodeToJson(CashierAccessCode instance) =>
    <String, dynamic>{
      'user_id': instance.userId,
      'code': instance.code,
      'expires_at': instance.expiresAt.toIso8601String(),
    };

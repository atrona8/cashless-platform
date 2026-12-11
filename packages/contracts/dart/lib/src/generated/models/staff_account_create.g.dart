// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'staff_account_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StaffAccountCreate _$StaffAccountCreateFromJson(Map<String, dynamic> json) =>
    StaffAccountCreate(
      displayName: json['display_name'] as String,
      email: json['email'] as String?,
      phone: json['phone'] as String?,
    );

Map<String, dynamic> _$StaffAccountCreateToJson(StaffAccountCreate instance) =>
    <String, dynamic>{
      'display_name': instance.displayName,
      'email': instance.email,
      'phone': instance.phone,
    };

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'staff_account_created.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StaffAccountCreated _$StaffAccountCreatedFromJson(Map<String, dynamic> json) =>
    StaffAccountCreated(
      user: StaffUser.fromJson(json['user'] as Map<String, dynamic>),
      login: json['login'] as String,
      temporaryPassword: json['temporary_password'] as String,
    );

Map<String, dynamic> _$StaffAccountCreatedToJson(
  StaffAccountCreated instance,
) => <String, dynamic>{
  'user': instance.user,
  'login': instance.login,
  'temporary_password': instance.temporaryPassword,
};

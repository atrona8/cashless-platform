// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'staff_session_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StaffSessionCreate _$StaffSessionCreateFromJson(Map<String, dynamic> json) =>
    StaffSessionCreate(
      cashierId: json['cashier_id'] as String,
      pin: json['pin'] as String,
    );

Map<String, dynamic> _$StaffSessionCreateToJson(StaffSessionCreate instance) =>
    <String, dynamic>{'cashier_id': instance.cashierId, 'pin': instance.pin};

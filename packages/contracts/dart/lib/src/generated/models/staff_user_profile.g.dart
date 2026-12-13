// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'staff_user_profile.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StaffUserProfile _$StaffUserProfileFromJson(Map<String, dynamic> json) =>
    StaffUserProfile(
      birthDate: json['birth_date'] == null
          ? null
          : DateTime.parse(json['birth_date'] as String),
      sex: $enumDecodeNullable(_$StaffUserProfileSexEnumMap, json['sex']),
      city: json['city'] as String?,
      district: json['district'] as String?,
      hasPhoto: json['has_photo'] as bool,
      complete: json['complete'] as bool,
      updatedAt: json['updated_at'] == null
          ? null
          : DateTime.parse(json['updated_at'] as String),
      phone: json['phone'] as String?,
      phoneVerified: json['phone_verified'] as bool,
    );

Map<String, dynamic> _$StaffUserProfileToJson(StaffUserProfile instance) =>
    <String, dynamic>{
      'birth_date': instance.birthDate?.toIso8601String(),
      'sex': instance.sex,
      'city': instance.city,
      'district': instance.district,
      'has_photo': instance.hasPhoto,
      'complete': instance.complete,
      'updated_at': instance.updatedAt?.toIso8601String(),
      'phone': instance.phone,
      'phone_verified': instance.phoneVerified,
    };

const _$StaffUserProfileSexEnumMap = {
  StaffUserProfileSex.female: 'FEMALE',
  StaffUserProfileSex.male: 'MALE',
  StaffUserProfileSex.undisclosed: 'UNDISCLOSED',
  StaffUserProfileSex.valueNull: null,
};

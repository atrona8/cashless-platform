// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_profile.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UserProfile _$UserProfileFromJson(Map<String, dynamic> json) => UserProfile(
  birthDate: json['birth_date'] == null
      ? null
      : DateTime.parse(json['birth_date'] as String),
  sex: $enumDecodeNullable(_$UserProfileSexEnumMap, json['sex']),
  city: json['city'] as String?,
  district: json['district'] as String?,
  hasPhoto: json['has_photo'] as bool,
  complete: json['complete'] as bool,
  updatedAt: json['updated_at'] == null
      ? null
      : DateTime.parse(json['updated_at'] as String),
);

Map<String, dynamic> _$UserProfileToJson(UserProfile instance) =>
    <String, dynamic>{
      'birth_date': instance.birthDate?.toIso8601String(),
      'sex': instance.sex,
      'city': instance.city,
      'district': instance.district,
      'has_photo': instance.hasPhoto,
      'complete': instance.complete,
      'updated_at': instance.updatedAt?.toIso8601String(),
    };

const _$UserProfileSexEnumMap = {
  UserProfileSex.female: 'FEMALE',
  UserProfileSex.male: 'MALE',
  UserProfileSex.undisclosed: 'UNDISCLOSED',
  UserProfileSex.valueNull: null,
};

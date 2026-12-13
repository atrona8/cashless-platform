// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_profile_update.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UserProfileUpdate _$UserProfileUpdateFromJson(Map<String, dynamic> json) =>
    UserProfileUpdate(
      birthDate: DateTime.parse(json['birth_date'] as String),
      sex: $enumDecode(_$UserProfileUpdateSexEnumMap, json['sex']),
      city: json['city'] as String?,
      district: json['district'] as String?,
    );

Map<String, dynamic> _$UserProfileUpdateToJson(UserProfileUpdate instance) =>
    <String, dynamic>{
      'birth_date': instance.birthDate.toIso8601String(),
      'sex': instance.sex,
      'city': instance.city,
      'district': instance.district,
    };

const _$UserProfileUpdateSexEnumMap = {
  UserProfileUpdateSex.female: 'FEMALE',
  UserProfileUpdateSex.male: 'MALE',
  UserProfileUpdateSex.undisclosed: 'UNDISCLOSED',
};

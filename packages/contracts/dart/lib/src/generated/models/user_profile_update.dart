// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'user_profile_update_sex.dart';

part 'user_profile_update.g.dart';

/// Corps de `putMyProfile` et `putMyStaffUserProfile` (remplacement). Date future ou avant 1900 refusée.
@JsonSerializable()
class UserProfileUpdate {
  const UserProfileUpdate({
    required this.birthDate,
    required this.sex,
    this.city,
    this.district,
  });

  factory UserProfileUpdate.fromJson(Map<String, Object?> json) =>
      _$UserProfileUpdateFromJson(json);

  @JsonKey(name: 'birth_date')
  final DateTime birthDate;
  final UserProfileUpdateSex sex;
  final String? city;
  final String? district;

  Map<String, Object?> toJson() => _$UserProfileUpdateToJson(this);
}

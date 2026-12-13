// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'staff_user_profile_sex.dart';
import 'timestamp.dart';

part 'staff_user_profile.g.dart';

/// Profil d'une personne du personnel : `UserProfile` plus le numéro et son état de vérification. `complete`.
/// exige aussi `phone_verified`.
///
@JsonSerializable()
class StaffUserProfile {
  const StaffUserProfile({
    required this.birthDate,
    required this.sex,
    required this.city,
    required this.district,
    required this.hasPhoto,
    required this.complete,
    required this.updatedAt,
    required this.phone,
    required this.phoneVerified,
  });

  factory StaffUserProfile.fromJson(Map<String, Object?> json) =>
      _$StaffUserProfileFromJson(json);

  @JsonKey(name: 'birth_date')
  final DateTime? birthDate;
  final StaffUserProfileSex? sex;
  final String? city;
  final String? district;
  @JsonKey(name: 'has_photo')
  final bool hasPhoto;
  final bool complete;
  @JsonKey(name: 'updated_at')
  final Timestamp? updatedAt;
  final String? phone;
  @JsonKey(name: 'phone_verified')
  final bool phoneVerified;

  Map<String, Object?> toJson() => _$StaffUserProfileToJson(this);
}

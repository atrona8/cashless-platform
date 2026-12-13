// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timestamp.dart';
import 'user_profile_sex.dart';

part 'user_profile.g.dart';

/// Profil d'un festivalier ou d'une personne du personnel (finalité : connaître le public et aider le support,.
/// ADR-353). Jamais bloquant. `complete` : date de naissance et sexe renseignés. Aucune donnée du profil n'est.
/// jamais placée dans une URL.
///
@JsonSerializable()
class UserProfile {
  const UserProfile({
    required this.birthDate,
    required this.sex,
    required this.city,
    required this.district,
    required this.hasPhoto,
    required this.complete,
    required this.updatedAt,
  });

  factory UserProfile.fromJson(Map<String, Object?> json) =>
      _$UserProfileFromJson(json);

  @JsonKey(name: 'birth_date')
  final DateTime? birthDate;
  final UserProfileSex? sex;
  final String? city;
  final String? district;
  @JsonKey(name: 'has_photo')
  final bool hasPhoto;
  final bool complete;
  @JsonKey(name: 'updated_at')
  final Timestamp? updatedAt;

  Map<String, Object?> toJson() => _$UserProfileToJson(this);
}

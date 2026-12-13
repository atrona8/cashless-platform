// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'profile_photo_media_type.dart';

part 'profile_photo.g.dart';

/// Photo de profil, en dépôt comme en lecture : `image/jpeg` ou `image/png`, 2 Mio décodés au plus, base64 strict.
/// Chiffrée en base ; jamais journalisée.
///
@JsonSerializable()
class ProfilePhoto {
  const ProfilePhoto({required this.mediaType, required this.dataBase64});

  factory ProfilePhoto.fromJson(Map<String, Object?> json) =>
      _$ProfilePhotoFromJson(json);

  @JsonKey(name: 'media_type')
  final ProfilePhotoMediaType mediaType;
  @JsonKey(name: 'data_base64')
  final String dataBase64;

  Map<String, Object?> toJson() => _$ProfilePhotoToJson(this);
}

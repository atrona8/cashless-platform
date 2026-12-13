// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'profile_photo.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ProfilePhoto _$ProfilePhotoFromJson(Map<String, dynamic> json) => ProfilePhoto(
  mediaType: $enumDecode(_$ProfilePhotoMediaTypeEnumMap, json['media_type']),
  dataBase64: json['data_base64'] as String,
);

Map<String, dynamic> _$ProfilePhotoToJson(ProfilePhoto instance) =>
    <String, dynamic>{
      'media_type': instance.mediaType,
      'data_base64': instance.dataBase64,
    };

const _$ProfilePhotoMediaTypeEnumMap = {
  ProfilePhotoMediaType.undefined0: 'image/jpeg',
  ProfilePhotoMediaType.undefined1: 'image/png',
};

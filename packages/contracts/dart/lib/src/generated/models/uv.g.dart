// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'uv.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Uv _$UvFromJson(Map<String, dynamic> json) => Uv(
  sold: (json['sold'] as num).toInt(),
  offered: (json['offered'] as num).toInt(),
  spent: (json['spent'] as num).toInt(),
  other: (json['other'] as num).toInt(),
  remaining: (json['remaining'] as num).toInt(),
);

Map<String, dynamic> _$UvToJson(Uv instance) => <String, dynamic>{
  'sold': instance.sold,
  'offered': instance.offered,
  'spent': instance.spent,
  'other': instance.other,
  'remaining': instance.remaining,
};

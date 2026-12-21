// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'devices3.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Devices3 _$Devices3FromJson(Map<String, dynamic> json) => Devices3(
  online: (json['online'] as num).toInt(),
  offline: (json['offline'] as num).toInt(),
  inactive: (json['inactive'] as num).toInt(),
);

Map<String, dynamic> _$Devices3ToJson(Devices3 instance) => <String, dynamic>{
  'online': instance.online,
  'offline': instance.offline,
  'inactive': instance.inactive,
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'by_kind.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ByKind _$ByKindFromJson(Map<String, dynamic> json) =>
    ByKind(kind: json['kind'] as String, count: (json['count'] as num).toInt());

Map<String, dynamic> _$ByKindToJson(ByKind instance) => <String, dynamic>{
  'kind': instance.kind,
  'count': instance.count,
};

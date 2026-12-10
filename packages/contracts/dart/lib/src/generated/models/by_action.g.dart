// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'by_action.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ByAction _$ByActionFromJson(Map<String, dynamic> json) => ByAction(
  action: json['action'] as String,
  count: (json['count'] as num).toInt(),
);

Map<String, dynamic> _$ByActionToJson(ByAction instance) => <String, dynamic>{
  'action': instance.action,
  'count': instance.count,
};

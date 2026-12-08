// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'topups_today.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TopupsToday _$TopupsTodayFromJson(Map<String, dynamic> json) => TopupsToday(
  currency: json['currency'] as String,
  total: (json['total'] as num).toInt(),
  app: (json['app'] as num).toInt(),
);

Map<String, dynamic> _$TopupsTodayToJson(TopupsToday instance) =>
    <String, dynamic>{
      'currency': instance.currency,
      'total': instance.total,
      'app': instance.app,
    };

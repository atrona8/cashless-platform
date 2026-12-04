// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_cash_position.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformCashPosition _$PlatformCashPositionFromJson(
  Map<String, dynamic> json,
) => PlatformCashPosition(
  currency: json['currency'] as String,
  total: (json['total'] as num).toInt(),
  events: (json['events'] as List<dynamic>)
      .map((e) => PlatformCashEvent.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PlatformCashPositionToJson(
  PlatformCashPosition instance,
) => <String, dynamic>{
  'currency': instance.currency,
  'total': instance.total,
  'events': instance.events,
};

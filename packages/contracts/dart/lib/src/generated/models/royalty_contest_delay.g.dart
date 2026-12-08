// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'royalty_contest_delay.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoyaltyContestDelay _$RoyaltyContestDelayFromJson(Map<String, dynamic> json) =>
    RoyaltyContestDelay(
      operatorId: json['operator_id'] as String,
      days: (json['days'] as num).toInt(),
      provisional: json['provisional'] as bool,
      confirmBy: json['confirm_by'] as String?,
    );

Map<String, dynamic> _$RoyaltyContestDelayToJson(
  RoyaltyContestDelay instance,
) => <String, dynamic>{
  'operator_id': instance.operatorId,
  'days': instance.days,
  'provisional': instance.provisional,
  'confirm_by': instance.confirmBy,
};

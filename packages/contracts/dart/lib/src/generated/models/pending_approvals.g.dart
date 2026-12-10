// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'pending_approvals.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PendingApprovals _$PendingApprovalsFromJson(Map<String, dynamic> json) =>
    PendingApprovals(
      count: (json['count'] as num).toInt(),
      byAction: (json['by_action'] as List<dynamic>)
          .map((e) => ByAction.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PendingApprovalsToJson(PendingApprovals instance) =>
    <String, dynamic>{'count': instance.count, 'by_action': instance.byAction};

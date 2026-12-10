// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'by_action.dart';

part 'pending_approvals.g.dart';

@JsonSerializable()
class PendingApprovals {
  const PendingApprovals({required this.count, required this.byAction});

  factory PendingApprovals.fromJson(Map<String, Object?> json) =>
      _$PendingApprovalsFromJson(json);

  final int count;
  @JsonKey(name: 'by_action')
  final List<ByAction> byAction;

  Map<String, Object?> toJson() => _$PendingApprovalsToJson(this);
}

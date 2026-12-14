// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'user_audit_entry.g.dart';

@JsonSerializable()
class UserAuditEntry {
  const UserAuditEntry({
    required this.action,
    required this.at,
    required this.actorDisplayName,
  });

  factory UserAuditEntry.fromJson(Map<String, Object?> json) =>
      _$UserAuditEntryFromJson(json);

  final String action;
  final DateTime at;

  /// Auteur affiché ; `null` pour une migration ou la commande d'exploitation.
  @JsonKey(name: 'actor_display_name')
  final String? actorDisplayName;

  Map<String, Object?> toJson() => _$UserAuditEntryToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'audit_event.g.dart';

/// Ligne du journal d'audit. La chaîne d'intégrité (`chain_key`, `seq`, `prev_hash`, `row_hash`) n'est jamais.
/// rendue.
///
@JsonSerializable()
class AuditEvent {
  const AuditEvent({
    required this.auditId,
    required this.occurredAt,
    required this.actorId,
    required this.actorRole,
    required this.action,
    required this.objectType,
    required this.objectId,
    required this.before,
    required this.after,
    required this.approverId,
    required this.origin,
    required this.requestId,
  });

  factory AuditEvent.fromJson(Map<String, Object?> json) =>
      _$AuditEventFromJson(json);

  /// Identifiant de la ligne, en texte.
  @JsonKey(name: 'audit_id')
  final String auditId;
  @JsonKey(name: 'occurred_at')
  final DateTime occurredAt;

  /// Auteur ; `null` pour une commande d'exploitation.
  @JsonKey(name: 'actor_id')
  final String? actorId;
  @JsonKey(name: 'actor_role')
  final String? actorRole;
  final String action;
  @JsonKey(name: 'object_type')
  final String? objectType;
  @JsonKey(name: 'object_id')
  final String? objectId;

  /// État avant, tel qu'enregistré.
  final dynamic before;

  /// État après, tel qu'enregistré.
  final dynamic after;
  @JsonKey(name: 'approver_id')
  final String? approverId;
  final String? origin;
  @JsonKey(name: 'request_id')
  final String? requestId;

  Map<String, Object?> toJson() => _$AuditEventToJson(this);
}

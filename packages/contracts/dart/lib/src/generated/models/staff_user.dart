// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'role_assignment.dart';
import 'staff_user_status.dart';
import 'timestamp.dart';
import 'user_audit_entry.dart';

part 'staff_user.g.dart';

@JsonSerializable()
class StaffUser {
  const StaffUser({
    required this.userId,
    required this.operatorId,
    required this.issuer,
    required this.subject,
    required this.displayName,
    required this.status,
    required this.createdAt,
    required this.disabledAt,
    required this.roleAssignments,
    this.email,
    this.phone,
    this.managed,
    this.canDisable,
    this.kcSyncPending,
    this.recentAudit,
  });

  factory StaffUser.fromJson(Map<String, Object?> json) =>
      _$StaffUserFromJson(json);

  @JsonKey(name: 'user_id')
  final String userId;

  /// Prestataire ; `null` pour une personne de la plateforme.
  @JsonKey(name: 'operator_id')
  final String? operatorId;
  final String issuer;
  final String subject;
  final String? email;
  final String? phone;
  @JsonKey(name: 'display_name')
  final String displayName;
  final StaffUserStatus status;
  @JsonKey(name: 'created_at')
  final Timestamp createdAt;
  @JsonKey(name: 'disabled_at')
  final DateTime? disabledAt;

  /// Attributions actives.
  @JsonKey(name: 'role_assignments')
  final List<RoleAssignment> roleAssignments;

  /// L'appelant gère au moins un rôle de la personne ; sinon lecture seule.
  final bool? managed;

  /// L'appelant peut désactiver (ou réactiver) le compte.
  @JsonKey(name: 'can_disable')
  final bool? canDisable;

  /// La réactivation n'a pas encore été répercutée dans le serveur d'identité ; elle sera rattrapée automatiquement. Toujours `false` pour une personne désactivée.
  @JsonKey(name: 'kc_sync_pending')
  final bool? kcSyncPending;

  /// Seulement dans la réponse de `getUser`.
  @JsonKey(name: 'recent_audit')
  final List<UserAuditEntry>? recentAudit;

  Map<String, Object?> toJson() => _$StaffUserToJson(this);
}

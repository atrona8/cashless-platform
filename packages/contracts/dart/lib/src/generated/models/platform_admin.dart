// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timestamp.dart';

part 'platform_admin.g.dart';

/// Attribution `PLATFORM_ADMIN` active (ou retirée, en réponse de `revokePlatformAdmin`).
@JsonSerializable()
class PlatformAdmin {
  const PlatformAdmin({
    required this.assignmentId,
    required this.userId,
    required this.displayName,
    required this.grantedAt,
    this.email,
    this.grantedBy,
    this.revokedAt,
  });

  factory PlatformAdmin.fromJson(Map<String, Object?> json) =>
      _$PlatformAdminFromJson(json);

  @JsonKey(name: 'assignment_id')
  final String assignmentId;
  @JsonKey(name: 'user_id')
  final String userId;
  @JsonKey(name: 'display_name')
  final String displayName;
  final String? email;
  @JsonKey(name: 'granted_at')
  final Timestamp grantedAt;
  @JsonKey(name: 'granted_by')
  final String? grantedBy;

  /// Posé seulement dans la réponse de `revokePlatformAdmin`.
  @JsonKey(name: 'revoked_at')
  final DateTime? revokedAt;

  Map<String, Object?> toJson() => _$PlatformAdminToJson(this);
}

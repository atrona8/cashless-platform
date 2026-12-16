// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timestamp.dart';

part 'merchant_admin.g.dart';

/// Administrateur actif d'un commerçant. Nom affiché, date d'attribution et identifiant de l'attribution seulement.
/// (jamais e-mail, téléphone, sujet ni identifiant de personne), avec ce que l'appelant peut faire sur cette ligne.
///
@JsonSerializable()
class MerchantAdmin {
  const MerchantAdmin({
    required this.assignmentId,
    required this.displayName,
    required this.grantedAt,
    required this.isSelf,
    required this.canRemove,
    required this.canResendInvitation,
  });

  factory MerchantAdmin.fromJson(Map<String, Object?> json) =>
      _$MerchantAdminFromJson(json);

  /// Attribution `MERCHANT_ADMIN` active ; identifiant des opérations `resendMerchantAdminInvitation` et `removeMerchantAdmin`.
  @JsonKey(name: 'assignment_id')
  final String assignmentId;
  @JsonKey(name: 'display_name')
  final String displayName;
  @JsonKey(name: 'granted_at')
  final Timestamp grantedAt;

  /// La ligne est celle de l'appelant (aucune action sur soi-même).
  @JsonKey(name: 'is_self')
  final bool isSelf;

  /// `removeMerchantAdmin` serait accepté sur cette ligne (règle « qui gère qui » de la mission E, jamais soi-même,.
  /// et il resterait au moins un autre administrateur actif). Calculé par la même fonction que l'opération.
  ///
  @JsonKey(name: 'can_remove')
  final bool canRemove;

  /// `resendMerchantAdminInvitation` serait accepté (même droit que `sendUserInvitation` : la personne a une adresse.
  /// e-mail, un compte du serveur d'identité de l'API, n'est pas l'appelant et n'a pas d'autre rôle que l'appelant ne.
  /// gère pas). Ne dit rien de l'état réel de l'invitation (le serveur d'identité ne le rend pas).
  ///
  @JsonKey(name: 'can_resend_invitation')
  final bool canResendInvitation;

  Map<String, Object?> toJson() => _$MerchantAdminToJson(this);
}

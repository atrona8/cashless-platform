// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'merchant_admin_invite.g.dart';

/// Personne à inviter comme administrateur du commerçant du chemin. L'identifiant de connexion est l'e-mail. Tout champ.
/// inconnu est ignoré (comme `StaffAccountCreate`) ; ni rôle, ni portée, ni téléphone : l'invitation se fait par lien.
///
@JsonSerializable()
class MerchantAdminInvite {
  const MerchantAdminInvite({required this.displayName, required this.email});

  factory MerchantAdminInvite.fromJson(Map<String, Object?> json) =>
      _$MerchantAdminInviteFromJson(json);

  @JsonKey(name: 'display_name')
  final String displayName;
  final String email;

  Map<String, Object?> toJson() => _$MerchantAdminInviteToJson(this);
}

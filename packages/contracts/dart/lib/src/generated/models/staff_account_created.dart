// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'staff_user.dart';

part 'staff_account_created.g.dart';

@JsonSerializable()
class StaffAccountCreated {
  const StaffAccountCreated({
    required this.user,
    required this.login,
    required this.temporaryPassword,
  });

  factory StaffAccountCreated.fromJson(Map<String, Object?> json) =>
      _$StaffAccountCreatedFromJson(json);

  final StaffUser user;

  /// Identifiant de connexion (e-mail en minuscules, ou téléphone).
  final String login;

  /// Mot de passe provisoire, à changer à la première connexion ; rendu une seule fois.
  @JsonKey(name: 'temporary_password')
  final String temporaryPassword;

  Map<String, Object?> toJson() => _$StaffAccountCreatedToJson(this);
}

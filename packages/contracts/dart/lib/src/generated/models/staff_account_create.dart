// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'staff_account_create.g.dart';

/// Personne à créer : `email` ou `phone` (E.164) obligatoire ; l'identifiant de connexion est l'e-mail, à défaut.
/// le téléphone. Tout champ inconnu est ignoré.
///
@JsonSerializable()
class StaffAccountCreate {
  const StaffAccountCreate({required this.displayName, this.email, this.phone});

  factory StaffAccountCreate.fromJson(Map<String, Object?> json) =>
      _$StaffAccountCreateFromJson(json);

  @JsonKey(name: 'display_name')
  final String displayName;
  final String? email;
  final String? phone;

  Map<String, Object?> toJson() => _$StaffAccountCreateToJson(this);
}

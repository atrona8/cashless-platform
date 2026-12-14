// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'staff_session_token_type.dart';

part 'staff_session.g.dart';

/// Réponse transitoire (E3), le jeton est un secret, jamais conservé ni rejoué par l'idempotence.
@JsonSerializable()
class StaffSession {
  const StaffSession({
    required this.accessToken,
    required this.tokenType,
    required this.expiresAt,
  });

  factory StaffSession.fromJson(Map<String, Object?> json) =>
      _$StaffSessionFromJson(json);

  /// Jeton du serveur d'identité ; à envoyer dans `X-Staff-Authorization` (`Bearer <jeton>`).
  @JsonKey(name: 'access_token')
  final String accessToken;
  @JsonKey(name: 'token_type')
  final StaffSessionTokenType tokenType;

  /// 12 h au plus après l'ouverture.
  @JsonKey(name: 'expires_at')
  final DateTime expiresAt;

  Map<String, Object?> toJson() => _$StaffSessionToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timestamp.dart';

part 'cashier_access_code.g.dart';

/// Code d'activation d'un caissier. Rendu une seule fois ; jamais relu, jamais journalisé.
@JsonSerializable()
class CashierAccessCode {
  const CashierAccessCode({
    required this.userId,
    required this.code,
    required this.expiresAt,
  });

  factory CashierAccessCode.fromJson(Map<String, Object?> json) =>
      _$CashierAccessCodeFromJson(json);

  @JsonKey(name: 'user_id')
  final String userId;

  /// Huit chiffres.
  final String code;
  @JsonKey(name: 'expires_at')
  final Timestamp expiresAt;

  Map<String, Object?> toJson() => _$CashierAccessCodeToJson(this);
}

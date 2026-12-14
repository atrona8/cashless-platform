// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'approval_token_issued.g.dart';

/// Réponse transitoire (E3), le jeton est un secret, jamais conservé ni rejoué par l'idempotence.
@JsonSerializable()
class ApprovalTokenIssued {
  const ApprovalTokenIssued({
    required this.approvalToken,
    required this.expiresAt,
  });

  factory ApprovalTokenIssued.fromJson(Map<String, Object?> json) =>
      _$ApprovalTokenIssuedFromJson(json);

  /// À envoyer dans `X-Approval-Token`, une seule fois.
  @JsonKey(name: 'approval_token')
  final String approvalToken;

  /// 5 min après l'émission.
  @JsonKey(name: 'expires_at')
  final DateTime expiresAt;

  Map<String, Object?> toJson() => _$ApprovalTokenIssuedToJson(this);
}

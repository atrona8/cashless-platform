// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'approval_token_create_operation_id.dart';

part 'approval_token_create.g.dart';

@JsonSerializable()
class ApprovalTokenCreate {
  const ApprovalTokenCreate({
    required this.approverId,
    required this.pin,
    required this.operationId,
    required this.actHash,
  });

  factory ApprovalTokenCreate.fromJson(Map<String, Object?> json) =>
      _$ApprovalTokenCreateFromJson(json);

  @JsonKey(name: 'approver_id')
  final String approverId;
  final String pin;

  /// Liste fermée ; toute autre valeur est refusée.
  @JsonKey(name: 'operation_id')
  final ApprovalTokenCreateOperationId operationId;

  /// SHA-256 de la requête canonique (méthode, chemin, corps en JSON canonique JCS RFC 8785, sans le jeton),.
  /// calculé par le terminal ; l'API l'enregistre, elle le compare à la requête reçue à l'usage.
  ///
  @JsonKey(name: 'act_hash')
  final String actHash;

  Map<String, Object?> toJson() => _$ApprovalTokenCreateToJson(this);
}

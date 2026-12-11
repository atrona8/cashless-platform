// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'psp_secret_create_provider.dart';

part 'psp_secret_create.g.dart';

/// Identifiants d'un PSP à déposer dans le coffre (ADR-348). Les valeurs ne sont jamais relues ni renvoyées.
///
@JsonSerializable()
class PspSecretCreate {
  const PspSecretCreate({
    required this.holderPartyId,
    required this.provider,
    required this.credentials,
    this.notificationSecret,
  });

  factory PspSecretCreate.fromJson(Map<String, Object?> json) =>
      _$PspSecretCreateFromJson(json);

  @JsonKey(name: 'holder_party_id')
  final String holderPartyId;
  final PspSecretCreateProvider provider;

  /// Champs propres au fournisseur (voir `storePspSecret`) ; tout autre champ est refusé `422`.
  final Map<String, String> credentials;
  @JsonKey(name: 'notification_secret')
  final String? notificationSecret;

  Map<String, Object?> toJson() => _$PspSecretCreateToJson(this);
}

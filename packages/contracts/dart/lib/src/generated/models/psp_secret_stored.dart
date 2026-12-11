// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'psp_secret_stored.g.dart';

@JsonSerializable()
class PspSecretStored {
  const PspSecretStored({required this.secretRef});

  factory PspSecretStored.fromJson(Map<String, Object?> json) =>
      _$PspSecretStoredFromJson(json);

  /// Référence à donner à `createPspConfiguration` ; jamais le secret.
  @JsonKey(name: 'secret_ref')
  final String secretRef;

  Map<String, Object?> toJson() => _$PspSecretStoredToJson(this);
}

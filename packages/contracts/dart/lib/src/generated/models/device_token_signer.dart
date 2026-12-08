// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'provider2.dart';

part 'device_token_signer.g.dart';

@JsonSerializable()
class DeviceTokenSigner {
  const DeviceTokenSigner({required this.provider, required this.keyId});

  factory DeviceTokenSigner.fromJson(Map<String, Object?> json) =>
      _$DeviceTokenSignerFromJson(json);

  final Provider2 provider;

  /// Identifiant de la clé, jamais la clé.
  @JsonKey(name: 'key_id')
  final String keyId;

  Map<String, Object?> toJson() => _$DeviceTokenSignerToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'push_token_registration_platform.dart';

part 'push_token_registration.g.dart';

@JsonSerializable()
class PushTokenRegistration {
  const PushTokenRegistration({required this.platform, required this.token});

  factory PushTokenRegistration.fromJson(Map<String, Object?> json) =>
      _$PushTokenRegistrationFromJson(json);

  final PushTokenRegistrationPlatform platform;

  /// Jeton Firebase de l'installation ; jamais rendu ni journalisé.
  final String token;

  Map<String, Object?> toJson() => _$PushTokenRegistrationToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'operator_email_settings_update_smtp_port.dart';

part 'operator_email_settings_update.g.dart';

/// Réglages du compte d'envoi (14f). `password` : facultatif, en écriture seule ; absent = mot de passe.
/// conservé.
///
@JsonSerializable()
class OperatorEmailSettingsUpdate {
  const OperatorEmailSettingsUpdate({
    required this.fromAddress,
    required this.displayName,
    required this.smtpHost,
    required this.smtpPort,
    required this.smtpUsername,
    this.password,
  });

  factory OperatorEmailSettingsUpdate.fromJson(Map<String, Object?> json) =>
      _$OperatorEmailSettingsUpdateFromJson(json);

  @JsonKey(name: 'from_address')
  final String fromAddress;
  @JsonKey(name: 'display_name')
  final String displayName;
  @JsonKey(name: 'smtp_host')
  final String smtpHost;
  @JsonKey(name: 'smtp_port')
  final OperatorEmailSettingsUpdateSmtpPort smtpPort;
  @JsonKey(name: 'smtp_username')
  final String smtpUsername;
  final String? password;

  Map<String, Object?> toJson() => _$OperatorEmailSettingsUpdateToJson(this);
}

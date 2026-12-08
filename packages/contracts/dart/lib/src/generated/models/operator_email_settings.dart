// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'last_test.dart';
import 'operator_email_settings_smtp_port.dart';
import 'timestamp.dart';

part 'operator_email_settings.g.dart';

/// Compte d'envoi des e-mails d'un prestataire (14f). AUCUNE propriété de mot de passe : `password_set` dit.
/// seulement s'il est enregistré.
///
@JsonSerializable()
class OperatorEmailSettings {
  const OperatorEmailSettings({
    required this.fromAddress,
    required this.displayName,
    required this.smtpHost,
    required this.smtpPort,
    required this.smtpUsername,
    required this.passwordSet,
    required this.passwordSetAt,
    required this.lastTest,
    required this.updatedAt,
  });

  factory OperatorEmailSettings.fromJson(Map<String, Object?> json) =>
      _$OperatorEmailSettingsFromJson(json);

  @JsonKey(name: 'from_address')
  final String fromAddress;
  @JsonKey(name: 'display_name')
  final String displayName;
  @JsonKey(name: 'smtp_host')
  final String smtpHost;
  @JsonKey(name: 'smtp_port')
  final OperatorEmailSettingsSmtpPort smtpPort;
  @JsonKey(name: 'smtp_username')
  final String smtpUsername;
  @JsonKey(name: 'password_set')
  final bool passwordSet;
  @JsonKey(name: 'password_set_at')
  final Timestamp? passwordSetAt;
  @JsonKey(name: 'last_test')
  final LastTest? lastTest;
  @JsonKey(name: 'updated_at')
  final Timestamp updatedAt;

  Map<String, Object?> toJson() => _$OperatorEmailSettingsToJson(this);
}

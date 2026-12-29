// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'operator_sms_account_sms_mode.dart';
import 'sms_failure_code.dart';
import 'sms_provider.dart';

part 'operator_sms_account.g.dart';

/// Compte SMS d'un prestataire (PLT-09). AUCUNE propriété de secret : `secret_set` dit seulement s'il est.
/// enregistré. `configured: false` : rien de réglé, les autres champs sont `null` ou `false`.
///
@JsonSerializable()
class OperatorSmsAccount {
  const OperatorSmsAccount({
    required this.configured,
    required this.provider,
    required this.senderId,
    required this.secretSet,
    required this.secretSetAt,
    required this.active,
    required this.lastTestAt,
    required this.lastTestOk,
    required this.lastTestFailureCode,
    required this.updatedAt,
    this.smsMode,
  });

  factory OperatorSmsAccount.fromJson(Map<String, Object?> json) =>
      _$OperatorSmsAccountFromJson(json);

  final bool configured;

  /// Compte par lequel partent les SMS du prestataire, déduit de l'état du compte : `OWN` son compte,.
  /// `PLATFORM` celui de la plateforme.
  ///
  @JsonKey(name: 'sms_mode')
  final OperatorSmsAccountSmsMode? smsMode;
  final SmsProvider? provider;
  @JsonKey(name: 'sender_id')
  final String? senderId;
  @JsonKey(name: 'secret_set')
  final bool secretSet;
  @JsonKey(name: 'secret_set_at')
  final DateTime? secretSetAt;
  final bool active;
  @JsonKey(name: 'last_test_at')
  final DateTime? lastTestAt;
  @JsonKey(name: 'last_test_ok')
  final bool? lastTestOk;
  @JsonKey(name: 'last_test_failure_code')
  final SmsFailureCode? lastTestFailureCode;
  @JsonKey(name: 'updated_at')
  final DateTime? updatedAt;

  Map<String, Object?> toJson() => _$OperatorSmsAccountToJson(this);
}

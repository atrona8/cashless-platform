// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sms_provider.dart';

part 'operator_sms_account_update.g.dart';

@JsonSerializable()
class OperatorSmsAccountUpdate {
  const OperatorSmsAccountUpdate({
    required this.provider,
    required this.senderId,
    this.secret,
  });

  factory OperatorSmsAccountUpdate.fromJson(Map<String, Object?> json) =>
      _$OperatorSmsAccountUpdateFromJson(json);

  final SmsProvider provider;

  /// Nom d'émetteur alphanumérique de 11 caractères au plus, ou numéro au format E.164.
  @JsonKey(name: 'sender_id')
  final String senderId;

  /// Secret du fournisseur ; absent, le secret enregistré est conservé. Jamais rendu, jamais journalisé.
  final String? secret;

  Map<String, Object?> toJson() => _$OperatorSmsAccountUpdateToJson(this);
}

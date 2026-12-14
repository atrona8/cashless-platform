// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'cashier_activation.g.dart';

@JsonSerializable()
class CashierActivation {
  const CashierActivation({required this.code, required this.pin});

  factory CashierActivation.fromJson(Map<String, Object?> json) =>
      _$CashierActivationFromJson(json);

  /// Code d'activation reçu ; jamais renvoyé ni journalisé.
  final String code;

  /// PIN choisi ; refusé s'il est trop simple (`422 PIN_TOO_WEAK`) ; jamais renvoyé ni journalisé.
  final String pin;

  Map<String, Object?> toJson() => _$CashierActivationToJson(this);
}

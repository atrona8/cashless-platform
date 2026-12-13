// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'cashier_state.dart';
import 'device_cashier_role.dart';

part 'device_cashier.g.dart';

@JsonSerializable()
class DeviceCashier {
  const DeviceCashier({
    required this.cashierId,
    required this.displayName,
    required this.role,
    required this.state,
    this.lockedUntil,
  });

  factory DeviceCashier.fromJson(Map<String, Object?> json) =>
      _$DeviceCashierFromJson(json);

  @JsonKey(name: 'cashier_id')
  final String cashierId;
  @JsonKey(name: 'display_name')
  final String displayName;

  /// Rôle de la personne sur l'événement du terminal (E9). Seul un `CASHIER` ouvre une session.
  final DeviceCashierRole role;
  final CashierState state;

  /// Fin du blocage, pour l'état `LOCKED` seulement.
  @JsonKey(name: 'locked_until')
  final DateTime? lockedUntil;

  Map<String, Object?> toJson() => _$DeviceCashierToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';

part 'desk_debt.g.dart';

/// Dette du détenteur du guichet envers la plateforme (ADR-313), en unités mineures de `currency`.
@JsonSerializable()
class DeskDebt {
  const DeskDebt({
    required this.ledgerId,
    required this.eventId,
    required this.deskHolderId,
    required this.inCashDesks,
    required this.inTransit,
    required this.deposited,
    required this.writtenOff,
    required this.outstanding,
    required this.currency,
    required this.writeoffOpensAt,
  });

  factory DeskDebt.fromJson(Map<String, Object?> json) =>
      _$DeskDebtFromJson(json);

  @JsonKey(name: 'ledger_id')
  final String ledgerId;
  @JsonKey(name: 'event_id')
  final String eventId;

  /// Partie titulaire des caisses et du transit ; `null` si le grand livre n'en a pas.
  @JsonKey(name: 'desk_holder_id')
  final String? deskHolderId;

  /// Somme des soldes `A-CAISSE-*`.
  @JsonKey(name: 'in_cash_desks')
  final int inCashDesks;

  /// Solde de `A-TRANSIT`.
  @JsonKey(name: 'in_transit')
  final int inTransit;

  /// Total des dépôts `CASH_DEPOSIT`.
  final int deposited;

  /// Total passé en créance (`DESK_DEBT_TO_OPERATOR`).
  @JsonKey(name: 'written_off')
  final int writtenOff;

  /// Reste dû à la plateforme (`in_cash_desks + in_transit`).
  final int outstanding;
  final Currency currency;

  /// Date d'ouverture du passage en créance ; `null` si l'événement n'est pas clos ou le grand livre `LEGACY`.
  @JsonKey(name: 'writeoff_opens_at')
  final DateTime? writeoffOpensAt;

  Map<String, Object?> toJson() => _$DeskDebtToJson(this);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'by_event.dart';
import 'by_method.dart';
import 'operator_app_ledger_customer_app_mode.dart';
import 'timestamp.dart';
import 'to_refund.dart';

part 'operator_app_ledger.g.dart';

/// Grand livre partiel de l'application cliente d'un prestataire (14f), en lecture. Montants en unités mineures.
/// `to_refund.items` : au plus 100 lignes, les plus récentes ; `count` = total réel. Aucun champ personnel autre.
/// que le numéro masqué.
///
@JsonSerializable()
class OperatorAppLedger {
  const OperatorAppLedger({
    required this.generatedAt,
    required this.customerAppMode,
    required this.byMethod,
    required this.byEvent,
    required this.toRefund,
  });

  factory OperatorAppLedger.fromJson(Map<String, Object?> json) =>
      _$OperatorAppLedgerFromJson(json);

  @JsonKey(name: 'generated_at')
  final Timestamp generatedAt;

  /// Mode de l'application cliente du prestataire ; `NONE` en production.
  @JsonKey(name: 'customer_app_mode')
  final OperatorAppLedgerCustomerAppMode customerAppMode;
  @JsonKey(name: 'by_method')
  final List<ByMethod> byMethod;
  @JsonKey(name: 'by_event')
  final List<ByEvent> byEvent;
  @JsonKey(name: 'to_refund')
  final ToRefund toRefund;

  Map<String, Object?> toJson() => _$OperatorAppLedgerToJson(this);
}

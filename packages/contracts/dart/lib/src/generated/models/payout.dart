// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount.dart';
import 'currency.dart';
import 'payout_method.dart';
import 'payout_status.dart';

part 'payout.g.dart';

/// Versement. Ne porte jamais l'IBAN ni le numéro : ils ne sortent que du CSV d'`exportPayoutBatch`.
@JsonSerializable()
class Payout {
  const Payout({
    required this.payoutId,
    required this.ledgerId,
    required this.approvalRequestId,
    required this.beneficiaryPartyId,
    required this.amount,
    required this.currency,
    required this.method,
    required this.status,
    required this.initiatedAt,
    required this.initiatedBy,
    required this.approvedBy,
    this.dueDate,
    this.preparedAt,
    this.blockedReason,
    this.resultEntryNo,
    this.externalReference,
    this.failureReason,
    this.confirmedBy,
    this.confirmedAt,
    this.initiatedTransactionId,
    this.settledTransactionId,
  });

  factory Payout.fromJson(Map<String, Object?> json) => _$PayoutFromJson(json);

  @JsonKey(name: 'payout_id')
  final String payoutId;
  @JsonKey(name: 'ledger_id')
  final String ledgerId;

  /// Lot (demande d'approbation `PAYOUT`) ; null pour un versement préparé par le système (ADR-420).
  @JsonKey(name: 'approval_request_id')
  final String? approvalRequestId;

  /// Null pour le versement du compte légal (ADR-420).
  @JsonKey(name: 'beneficiary_party_id')
  final String? beneficiaryPartyId;
  final Amount amount;
  final Currency currency;
  final PayoutMethod method;
  final PayoutStatus status;

  /// Échéance du versement unique `PLATFORM` (calendrier du pays, jours fermés du prestataire).
  @JsonKey(name: 'due_date')
  final DateTime? dueDate;

  /// Préparation par le système (état `PREPARED`) ; null pour un versement de lot.
  @JsonKey(name: 'prepared_at')
  final DateTime? preparedAt;

  /// Motif du blocage (état `BLOCKED`) ; null sinon.
  @JsonKey(name: 'blocked_reason')
  final String? blockedReason;

  /// Numéro de la dernière saisie du résultat (modèle `PLATFORM`, ADR-418), absent avant toute saisie. Tant que.
  /// la saisie n'est pas validée (`INITIATED`), `external_reference` (payé) ou `failure_reason` (échec) la porte.
  /// `validatePayoutResult` et `rejectPayoutResult` le renvoient.
  ///
  @JsonKey(name: 'result_entry_no')
  final int? resultEntryNo;
  @JsonKey(name: 'external_reference')
  final String? externalReference;
  @JsonKey(name: 'failure_reason')
  final String? failureReason;
  @JsonKey(name: 'initiated_at')
  final DateTime initiatedAt;
  @JsonKey(name: 'initiated_by')
  final String initiatedBy;

  /// Null tant que personne n'a validé (état `PREPARED` ou `BLOCKED`, ADR-420).
  @JsonKey(name: 'approved_by')
  final String? approvedBy;
  @JsonKey(name: 'confirmed_by')
  final String? confirmedBy;
  @JsonKey(name: 'confirmed_at')
  final DateTime? confirmedAt;
  @JsonKey(name: 'initiated_transaction_id')
  final String? initiatedTransactionId;
  @JsonKey(name: 'settled_transaction_id')
  final String? settledTransactionId;

  Map<String, Object?> toJson() => _$PayoutToJson(this);
}

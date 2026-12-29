// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'anomaly_resolution_debit.dart';

part 'anomaly_resolution.g.dart';

/// Résolution d'une anomalie : demande en cours (`approved_by` et `transaction_id` `null`) ou écriture produite.
/// Montants en unités mineures, calculés par le serveur.
///
@JsonSerializable()
class AnomalyResolution {
  const AnomalyResolution({
    required this.approvalRequestId,
    required this.amount,
    required this.debits,
    required this.requestedBy,
    required this.approvedBy,
    required this.transactionId,
  });

  factory AnomalyResolution.fromJson(Map<String, Object?> json) =>
      _$AnomalyResolutionFromJson(json);

  @JsonKey(name: 'approval_request_id')
  final String approvalRequestId;
  final int amount;

  /// Parties débitées ; vide quand l'anomalie est close sans écriture.
  final List<AnomalyResolutionDebit> debits;

  /// Auteur de la demande.
  @JsonKey(name: 'requested_by')
  final String requestedBy;

  /// Valideur, toujours différent de l'auteur.
  @JsonKey(name: 'approved_by')
  final String? approvedBy;

  /// Écriture produite.
  @JsonKey(name: 'transaction_id')
  final String? transactionId;

  Map<String, Object?> toJson() => _$AnomalyResolutionToJson(this);
}

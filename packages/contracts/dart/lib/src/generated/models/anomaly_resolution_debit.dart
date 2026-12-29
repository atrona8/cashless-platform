// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'anomaly_resolution_debit_party.dart';

part 'anomaly_resolution_debit.g.dart';

@JsonSerializable()
class AnomalyResolutionDebit {
  const AnomalyResolutionDebit({required this.party, required this.amount});

  factory AnomalyResolutionDebit.fromJson(Map<String, Object?> json) =>
      _$AnomalyResolutionDebitFromJson(json);

  /// Portefeuille du festivalier (vente tardive seulement) ou partie qui supporte le reste.
  final AnomalyResolutionDebitParty party;
  final int amount;

  Map<String, Object?> toJson() => _$AnomalyResolutionDebitToJson(this);
}

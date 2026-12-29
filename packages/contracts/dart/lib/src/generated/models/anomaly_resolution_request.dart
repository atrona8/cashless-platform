// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'anomaly_resolution_request.g.dart';

/// Aucun montant ni partie débitée ; le serveur les calcule.
@JsonSerializable()
class AnomalyResolutionRequest {
  const AnomalyResolutionRequest({required this.reason, this.softwareFault});

  factory AnomalyResolutionRequest.fromJson(Map<String, Object?> json) =>
      _$AnomalyResolutionRequestFromJson(json);

  final String reason;

  /// La perte vient d'un défaut du logiciel.
  @JsonKey(name: 'software_fault')
  final bool? softwareFault;

  Map<String, Object?> toJson() => _$AnomalyResolutionRequestToJson(this);
}

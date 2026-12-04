// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'desk_debt_writeoff_request.g.dart';

@JsonSerializable()
class DeskDebtWriteoffRequest {
  const DeskDebtWriteoffRequest({required this.reason});

  factory DeskDebtWriteoffRequest.fromJson(Map<String, Object?> json) =>
      _$DeskDebtWriteoffRequestFromJson(json);

  /// Motif du passage en créance, consigné dans la demande d'approbation.
  final String reason;

  Map<String, Object?> toJson() => _$DeskDebtWriteoffRequestToJson(this);
}

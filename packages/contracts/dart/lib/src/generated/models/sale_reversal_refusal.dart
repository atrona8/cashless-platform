// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'sale_reversal_refusal.g.dart';

@JsonSerializable()
class SaleReversalRefusal {
  const SaleReversalRefusal({required this.refusalReason});

  factory SaleReversalRefusal.fromJson(Map<String, Object?> json) =>
      _$SaleReversalRefusalFromJson(json);

  /// Motif du refus, affiché par le terminal.
  @JsonKey(name: 'refusal_reason')
  final String refusalReason;

  Map<String, Object?> toJson() => _$SaleReversalRefusalToJson(this);
}

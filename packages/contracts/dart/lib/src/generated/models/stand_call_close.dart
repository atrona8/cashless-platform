// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stand_call_close_outcome.dart';

part 'stand_call_close.g.dart';

@JsonSerializable()
class StandCallClose {
  const StandCallClose({required this.outcome});

  factory StandCallClose.fromJson(Map<String, Object?> json) =>
      _$StandCallCloseFromJson(json);

  /// Résultat de l'appel (jamais `CANCELLED_BY_STAND`, réservé au terminal).
  final StandCallCloseOutcome outcome;

  Map<String, Object?> toJson() => _$StandCallCloseToJson(this);
}

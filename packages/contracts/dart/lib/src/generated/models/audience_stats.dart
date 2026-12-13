// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'cells.dart';

part 'audience_stats.g.dart';

/// Grille âge × sexe du public d'un événement. 18 cases toujours ; une case de 1 à 4 est masquée (`count` nul).
/// Aucun champ de total ni de marge.
///
@JsonSerializable()
class AudienceStats {
  const AudienceStats({
    required this.eventId,
    required this.ageReferenceDate,
    required this.minCellSize,
    required this.cells,
  });

  factory AudienceStats.fromJson(Map<String, Object?> json) =>
      _$AudienceStatsFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'age_reference_date')
  final DateTime ageReferenceDate;

  /// Taille minimale d'une case affichée (5).
  @JsonKey(name: 'min_cell_size')
  final int minCellSize;
  final List<Cells> cells;

  Map<String, Object?> toJson() => _$AudienceStatsToJson(this);
}

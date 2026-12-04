// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Modèle des fonds du grand livre de l'événement (lecture seule, ADR-313). `PLATFORM` : la plateforme émet les UV.
/// et détient les comptes d'argent, chaque achat d'UV passe par `C-CONVERSION`. `LEGACY` : événements ouverts.
/// avant la migration 0106, inchangés. Toute création d'événement par l'API pose `PLATFORM` ; aucun champ de.
/// création ni de modification ne permet de le choisir.
///
@JsonEnum()
enum FundsModel {
  @JsonValue('LEGACY')
  legacy('LEGACY'),
  @JsonValue('PLATFORM')
  platform('PLATFORM');

  const FundsModel(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}

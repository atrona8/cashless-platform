// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'other_payment_proof.g.dart';

/// Preuve d'un paiement « Autre » : les 4 derniers caractères de la référence, ou la photo du reçu (JPEG ou PNG,.
/// 2 Mio décodés au plus). La photo est chiffrée au stockage, lisible par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`.
/// seulement (`getOtherPaymentReceipt`), et n'est jamais journalisée.
///
@JsonSerializable()
class OtherPaymentProof {
  const OtherPaymentProof();

  factory OtherPaymentProof.fromJson(Map<String, Object?> json) =>
      _$OtherPaymentProofFromJson(json);

  Map<String, Object?> toJson() => _$OtherPaymentProofToJson(this);
}

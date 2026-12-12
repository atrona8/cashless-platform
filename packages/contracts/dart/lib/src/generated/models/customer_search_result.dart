// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'wallet_overview.dart';

part 'customer_search_result.g.dart';

@JsonSerializable()
class CustomerSearchResult {
  const CustomerSearchResult({
    required this.maskedPhone,
    required this.wallets,
    this.customerId,
  });

  factory CustomerSearchResult.fromJson(Map<String, Object?> json) =>
      _$CustomerSearchResultFromJson(json);

  /// Numéro masqué (indicatif, deux chiffres, étoiles, deux derniers chiffres).
  @JsonKey(name: 'masked_phone')
  final String maskedPhone;

  /// Identifiant du compte festivalier trouvé, pour ouvrir sa fiche d'assistance (`getCustomerUserProfile`).
  /// Rempli seulement pour `OPERATOR_ADMIN`, seul rôle de la recherche qui lit un profil nominatif ;.
  /// `null` pour `ORGANIZER_ADMIN` et `SUPERVISOR`, et quand aucun compte n'est trouvé.
  ///
  @JsonKey(name: 'customer_id')
  final String? customerId;
  final List<WalletOverview> wallets;

  Map<String, Object?> toJson() => _$CustomerSearchResultToJson(this);
}

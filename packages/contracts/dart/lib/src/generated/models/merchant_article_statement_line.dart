// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'merchant_article_statement_line.g.dart';

/// `item_id`, les libellés, le taux et les quantités sont `null` pour les ventes sans détail d'article.
///
@JsonSerializable()
class MerchantArticleStatementLine {
  const MerchantArticleStatementLine({
    required this.itemId,
    required this.labelFr,
    required this.labelEn,
    required this.vatRateBps,
    required this.soldQuantity,
    required this.soldAmount,
    required this.voidedQuantity,
    required this.voidedAmount,
    required this.netQuantity,
    required this.netAmount,
    required this.netTaxAmount,
    required this.netAmountExclTax,
  });

  factory MerchantArticleStatementLine.fromJson(Map<String, Object?> json) =>
      _$MerchantArticleStatementLineFromJson(json);

  @JsonKey(name: 'item_id')
  final String? itemId;
  @JsonKey(name: 'label_fr')
  final String? labelFr;
  @JsonKey(name: 'label_en')
  final String? labelEn;

  /// Taux de TVA en points de base.
  @JsonKey(name: 'vat_rate_bps')
  final int? vatRateBps;
  @JsonKey(name: 'sold_quantity')
  final int? soldQuantity;
  @JsonKey(name: 'sold_amount')
  final int soldAmount;
  @JsonKey(name: 'voided_quantity')
  final int? voidedQuantity;
  @JsonKey(name: 'voided_amount')
  final int voidedAmount;
  @JsonKey(name: 'net_quantity')
  final int? netQuantity;

  /// Ventes moins annulations.
  @JsonKey(name: 'net_amount')
  final int netAmount;

  /// Taxe du net : `arrondi(line_total × taux / (10 000 + taux))` par ligne de vente, au plus proche (la moitié.
  /// s'éloigne de zéro), puis somme ; les ventes annulées sont retirées. `null` sans détail d'article.
  ///
  @JsonKey(name: 'net_tax_amount')
  final int? netTaxAmount;

  /// `net_amount` moins `net_tax_amount`. `null` sans détail d'article.
  @JsonKey(name: 'net_amount_excl_tax')
  final int? netAmountExclTax;

  Map<String, Object?> toJson() => _$MerchantArticleStatementLineToJson(this);
}

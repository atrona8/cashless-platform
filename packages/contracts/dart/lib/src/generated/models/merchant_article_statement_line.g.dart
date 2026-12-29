// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_article_statement_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantArticleStatementLine _$MerchantArticleStatementLineFromJson(
  Map<String, dynamic> json,
) => MerchantArticleStatementLine(
  itemId: json['item_id'] as String?,
  labelFr: json['label_fr'] as String?,
  labelEn: json['label_en'] as String?,
  vatRateBps: (json['vat_rate_bps'] as num?)?.toInt(),
  soldQuantity: (json['sold_quantity'] as num?)?.toInt(),
  soldAmount: (json['sold_amount'] as num).toInt(),
  voidedQuantity: (json['voided_quantity'] as num?)?.toInt(),
  voidedAmount: (json['voided_amount'] as num).toInt(),
  netQuantity: (json['net_quantity'] as num?)?.toInt(),
  netAmount: (json['net_amount'] as num).toInt(),
  netTaxAmount: (json['net_tax_amount'] as num?)?.toInt(),
  netAmountExclTax: (json['net_amount_excl_tax'] as num?)?.toInt(),
);

Map<String, dynamic> _$MerchantArticleStatementLineToJson(
  MerchantArticleStatementLine instance,
) => <String, dynamic>{
  'item_id': instance.itemId,
  'label_fr': instance.labelFr,
  'label_en': instance.labelEn,
  'vat_rate_bps': instance.vatRateBps,
  'sold_quantity': instance.soldQuantity,
  'sold_amount': instance.soldAmount,
  'voided_quantity': instance.voidedQuantity,
  'voided_amount': instance.voidedAmount,
  'net_quantity': instance.netQuantity,
  'net_amount': instance.netAmount,
  'net_tax_amount': instance.netTaxAmount,
  'net_amount_excl_tax': instance.netAmountExclTax,
};

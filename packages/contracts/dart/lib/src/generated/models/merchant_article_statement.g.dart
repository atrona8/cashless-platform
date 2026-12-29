// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_article_statement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantArticleStatement _$MerchantArticleStatementFromJson(
  Map<String, dynamic> json,
) => MerchantArticleStatement(
  eventId: json['event_id'] as String,
  partyId: json['party_id'] as String,
  currency: json['currency'] as String,
  data: (json['data'] as List<dynamic>)
      .map(
        (e) => MerchantArticleStatementLine.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
);

Map<String, dynamic> _$MerchantArticleStatementToJson(
  MerchantArticleStatement instance,
) => <String, dynamic>{
  'event_id': instance.eventId,
  'party_id': instance.partyId,
  'currency': instance.currency,
  'data': instance.data,
};

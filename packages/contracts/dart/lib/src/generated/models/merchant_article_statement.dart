// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'currency.dart';
import 'merchant_article_statement_line.dart';

part 'merchant_article_statement.g.dart';

/// Relevé d'un commerçant par article et par taux pour un événement. Montants en unités mineures.
@JsonSerializable()
class MerchantArticleStatement {
  const MerchantArticleStatement({
    required this.eventId,
    required this.partyId,
    required this.currency,
    required this.data,
  });

  factory MerchantArticleStatement.fromJson(Map<String, Object?> json) =>
      _$MerchantArticleStatementFromJson(json);

  @JsonKey(name: 'event_id')
  final String eventId;
  @JsonKey(name: 'party_id')
  final String partyId;
  final Currency currency;

  /// Une ligne par article et par taux.
  final List<MerchantArticleStatementLine> data;

  Map<String, Object?> toJson() => _$MerchantArticleStatementToJson(this);
}

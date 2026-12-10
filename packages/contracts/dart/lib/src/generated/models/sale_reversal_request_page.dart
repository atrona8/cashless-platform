// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sale_reversal_request.dart';

part 'sale_reversal_request_page.g.dart';

@JsonSerializable()
class SaleReversalRequestPage {
  const SaleReversalRequestPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory SaleReversalRequestPage.fromJson(Map<String, Object?> json) =>
      _$SaleReversalRequestPageFromJson(json);

  final List<SaleReversalRequest> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$SaleReversalRequestPageToJson(this);
}

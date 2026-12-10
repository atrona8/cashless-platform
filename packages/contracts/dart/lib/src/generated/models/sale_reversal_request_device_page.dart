// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sale_reversal_request_device_view.dart';

part 'sale_reversal_request_device_page.g.dart';

@JsonSerializable()
class SaleReversalRequestDevicePage {
  const SaleReversalRequestDevicePage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory SaleReversalRequestDevicePage.fromJson(Map<String, Object?> json) =>
      _$SaleReversalRequestDevicePageFromJson(json);

  final List<SaleReversalRequestDeviceView> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$SaleReversalRequestDevicePageToJson(this);
}

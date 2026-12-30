// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cash_topup_correction_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CashTopupCorrectionPage _$CashTopupCorrectionPageFromJson(
  Map<String, dynamic> json,
) => CashTopupCorrectionPage(
  data: (json['data'] as List<dynamic>)
      .map((e) => CashTopupCorrection.fromJson(e as Map<String, dynamic>))
      .toList(),
  hasMore: json['has_more'] as bool,
  nextCursor: json['next_cursor'] as String?,
);

Map<String, dynamic> _$CashTopupCorrectionPageToJson(
  CashTopupCorrectionPage instance,
) => <String, dynamic>{
  'data': instance.data,
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'issuance_coverage.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IssuanceCoverage _$IssuanceCoverageFromJson(Map<String, dynamic> json) =>
    IssuanceCoverage(
      items: (json['items'] as List<dynamic>)
          .map((e) => IssuanceCoverageItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$IssuanceCoverageToJson(IssuanceCoverage instance) =>
    <String, dynamic>{'items': instance.items};

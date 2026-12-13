// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cells.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Cells _$CellsFromJson(Map<String, dynamic> json) => Cells(
  ageBand: $enumDecode(_$AgeBandEnumMap, json['age_band']),
  sex: $enumDecode(_$SexEnumMap, json['sex']),
  count: (json['count'] as num?)?.toInt(),
  masked: json['masked'] as bool,
);

Map<String, dynamic> _$CellsToJson(Cells instance) => <String, dynamic>{
  'age_band': instance.ageBand,
  'sex': instance.sex,
  'count': instance.count,
  'masked': instance.masked,
};

const _$AgeBandEnumMap = {
  AgeBand.under18: 'UNDER_18',
  AgeBand.value1824: '18_24',
  AgeBand.value2534: '25_34',
  AgeBand.value3544: '35_44',
  AgeBand.value4554: '45_54',
  AgeBand.value55Plus: '55_PLUS',
};

const _$SexEnumMap = {
  Sex.female: 'FEMALE',
  Sex.male: 'MALE',
  Sex.undisclosed: 'UNDISCLOSED',
};

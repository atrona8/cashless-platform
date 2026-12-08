// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payouts_to_process.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayoutsToProcess _$PayoutsToProcessFromJson(Map<String, dynamic> json) =>
    PayoutsToProcess(
      toValidate: (json['to_validate'] as num).toInt(),
      toPay: (json['to_pay'] as num).toInt(),
    );

Map<String, dynamic> _$PayoutsToProcessToJson(PayoutsToProcess instance) =>
    <String, dynamic>{
      'to_validate': instance.toValidate,
      'to_pay': instance.toPay,
    };

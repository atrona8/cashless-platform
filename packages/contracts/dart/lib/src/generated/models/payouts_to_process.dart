// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'payouts_to_process.g.dart';

@JsonSerializable()
class PayoutsToProcess {
  const PayoutsToProcess({required this.toValidate, required this.toPay});

  factory PayoutsToProcess.fromJson(Map<String, Object?> json) =>
      _$PayoutsToProcessFromJson(json);

  @JsonKey(name: 'to_validate')
  final int toValidate;
  @JsonKey(name: 'to_pay')
  final int toPay;

  Map<String, Object?> toJson() => _$PayoutsToProcessToJson(this);
}
